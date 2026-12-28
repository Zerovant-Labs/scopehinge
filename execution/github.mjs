import {spawnSync} from "node:child_process"
import {existsSync,realpathSync} from "node:fs"
import {fileURLToPath} from "node:url"
const repo="Zerovant-Labs/scopehinge"
const url="https://github.com/"+repo+".git"
const root=realpathSync(fileURLToPath(new URL("../",import.meta.url)))
const mode=process.argv[2]
function stop(message){console.error(message);process.exit(1)}
if(!["init","verify","push"].includes(mode)||process.argv.length!==3)stop("Use node execution/github.mjs init, verify or push")
if(root!==realpathSync(process.cwd())||!existsSync("AGENTS.md")||!existsSync("PROGRESS.md"))stop("Run in the extracted scopehinge project root.")
if(["GIT_DIR","GIT_WORK_TREE","GIT_INDEX_FILE","GIT_OBJECT_DIRECTORY"].some(k=>process.env[k]))stop("Clear Git repository overrides before running.")
const env={...process.env,GH_HOST:"github.com",GH_PROMPT_DISABLED:"1",GIT_TERMINAL_PROMPT:"0"}
function call(bin,args){
 const r=spawnSync(bin,args,{cwd:root,encoding:"utf8",env,timeout:90000})
 if(r.error)stop(bin+" unavailable or timed out. Check the result before retrying.")
 return {ok:r.status===0,out:r.stdout.trim(),err:r.stderr.trim()}
}
const git=(...a)=>call("git",a)
const gh=(...a)=>call("gh",a)
const required=(r,m)=>r.ok?r.out:stop(m)
const top=git("rev-parse","--show-toplevel")
if(top.ok&&realpathSync(top.out)!==root)stop("Do not initialise inside another working tree. Move the entire scopehinge folder outside it.")
if(!top.ok){
 if(mode!=="init"||existsSync(".git"))stop("Check local repository before continuing.")
 required(git("init","-b","main"),"Unable to initialise Git.")
}
if(required(git("symbolic-ref","--short","HEAD"),"Detached HEAD.")!=="main")stop("Expected main. Preserve the current branch and inspect before continuing.")
const remotes=required(git("remote"),"Unable to inspect remotes.").split(/\s+/).filter(Boolean)
if(remotes.some(r=>r!=="origin"))stop("Additional remotes found. Review project identity first.")
const accepted=new Set([url,url.slice(0,-4),"git@github.com:"+repo+".git","git@github.com:"+repo].map(s=>s.toLowerCase()))
function verifyRemote(){
 for(const a of [[],["--push"]]){
  const current=required(git("remote","get-url",...a,"--all","origin"),"Cannot read origin.")
  if(!accepted.has(current.toLowerCase()))stop("Unexpected fetch or push destination. Do not rewrite it.")
 }
 if(git("config","--get","remote.origin.mirror").out==="true")stop("Mirror push is prohibited.")
}
if(remotes.length)verifyRemote()
if(!gh("auth","status","--hostname","github.com").ok)stop("No verified GitHub CLI login. Run gh auth status on this computer. Continue implementation locally.")
const login=required(gh("api","user","--jq",".login"),"Unable to verify GitHub identity.")
console.log("GitHub CLI account:",login)
const view=()=>gh("api","repos/"+repo)
let response=view()
if(!response.ok){
 if(mode!=="init"||remotes.length||!(/HTTP 404|\(404\)/.test(response.err)))stop("Cannot verify target. Check connectivity and GitHub permissions. No push.")
 if(git("rev-parse","--verify","HEAD").ok)stop("Existing local history. Verify it belongs to ScopeHinge before manual private creation.")
 required(gh("repo","create",repo,"--private","--description","ScopeHinge | Evidence-backed project brief review"),"Private creation failed or the target exists without visibility. Inspect organisation permissions. No push.")
 response=view()
}
const info=JSON.parse(required(response,"Cannot confirm the newly created repository. No push."))
if(info.full_name?.toLowerCase()!==repo.toLowerCase()||info.private!==true||info.archived||info.fork||info.permissions?.push!==true)stop("Expected a private writable non-fork repository in Zerovant-Labs. No push.")
if(!remotes.length){
 if(mode!=="init")stop("Initialise the verified remote first.")
 if(info.size>0)stop("Existing project has content. Do not overlay. Clone separately and inspect.")
 required(git("remote","add","origin",url),"Unable to attach origin.")
}
verifyRemote()
const transport=(...a)=>git("-c","credential.https://github.com.helper=","-c","credential.https://github.com.helper=!gh auth git-credential",...a)
const refs=()=>required(transport("ls-remote","--refs","origin"),"Could not inspect remote refs with the selected Git transport.")
const rows=refs().split("\n").filter(Boolean)
const hash=rows.find(s=>s.endsWith("\trefs/heads/main"))?.split("\t")[0]
const head=git("rev-parse","--verify","HEAD")
if(rows.length&&!hash)stop("Remote has refs but no main. Do not overwrite.")
if(hash){
 if(!head.ok)stop("Remote already has commits. Clone into a separate folder and compare before resuming.")
 required(transport("fetch","--no-tags","origin","refs/heads/main"),"Fetch failed. Preserve local state.")
 if(!git("merge-base","--is-ancestor",hash,"HEAD").ok)stop("Remote is ahead or unrelated. Do not force-push. Inspect changes.")
}
console.log("Verified private target:",repo,hash||"empty")
if(mode==="push"){
 if(!head.ok)stop("No commit to push.")
 if(required(git("status","--porcelain"),"Cannot inspect worktree."))stop("Review uncommitted files before pushing.")
 if(!hash&&rows.length)stop("Unexpected remote history.")
 required(transport("push","--set-upstream","origin","HEAD:refs/heads/main"),"Push rejected. Do not force-push. Check branch rules or identity.")
 const updated=refs().split("\n").find(s=>s.endsWith("\trefs/heads/main"))
 if(updated!==head.out+"\trefs/heads/main")stop("Remote verification failed. Reconcile before retry.")
 console.log("Remote main matches verified local HEAD:",head.out)
}
