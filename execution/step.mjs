import { readFileSync } from "node:fs"
const spec = readFileSync(new URL("../AGENTS.md", import.meta.url), "utf8")
const id = (process.argv[2] || "").toUpperCase()
const map = {
  M00: [2,3], M01: [2,4,5], M02: [4,5,10], M03: [3,4,5], M04: [3,5,10],
  M05: [3,5,9], M06: [4,6,9], M07: [3,10], M08: [4,7,10], M09: [6,8,9],
  M10: [9,10,11], M11: [9,10,11]
}
if (!Object.hasOwn(map,id)) {
  console.error("Use node execution/step.mjs M00 through M11")
  process.exit(1)
}
const secs = spec.split(/^## (?=\d+\. )/m).slice(1)
const row = spec.split("\n").find(line=>line.startsWith("| "+id+" |"))
if (!row || secs.length!==12 || !spec.trimEnd().endsWith("EXECUTOR CONTRACT**")) throw Error("Incomplete specification")
console.log("Selected step only. Global owner instructions and section 0 still apply.\n"+row)
if (["M00","M08","M11"].includes(id)) console.log("Also read execution/GITHUB.md and execution/SETUP.md")
if (["M03","M05","M07"].includes(id)) console.log("Inspect execution/references/*.png")
if (["M02","M10"].includes(id)) console.log("Use execution/fixtures/review.json in tests only")
if (id==="M09") console.log("Also read execution/SETTLEMENT.md and execution/SETUP.md")
for(const index of map[id]) console.log("## "+secs[index])
console.log("Run the selected checks. Save real results in PROGRESS.md and continue to the next incomplete milestone.")
