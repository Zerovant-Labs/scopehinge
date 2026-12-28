import { MAX_UNDO_ENTRIES } from '../../shared/constants.ts'
import type {
  AgreementTerms,
  AgreementVersion,
  Decision,
  DeliveryAttempt,
  Edit,
  ManualReply,
  Point,
  Session,
  SourceOrigin,
  StatusFilter,
} from '../core/types.ts'
import { projectSession } from '../core/project.ts'
import { analyzeRequest, createDefaultDeps, createSessionFromResult, verifyEditProposal } from '../core/verify.ts'
import { selectCurrentSource } from './selectors.ts'

export interface AppState {
  draftInput: string
  draftOrigin: SourceOrigin
  session: Session | null
  undoStack: Session[]
  toast: { id: number; message: string; tone: 'neutral' | 'success' | 'warning' } | null
  aiSuggestions: Array<{
    id: string
    exactQuote: string
    label: string
    kind: 'task' | 'input' | 'constraint' | 'exclusion' | 'date' | 'style'
    owner: 'client' | 'builder' | 'unknown'
    modality: 'explicit' | 'uncertain' | 'conditional' | 'negative'
  }>
}

export const initialAppState: AppState = {
  draftInput: '',
  draftOrigin: 'pasted',
  session: null,
  undoStack: [],
  toast: null,
  aiSuggestions: [],
}

export type AppAction =
  | { type: 'SET_INPUT'; text: string; origin?: SourceOrigin }
  | { type: 'ANALYZE'; text: string; origin?: SourceOrigin }
  | { type: 'REPLACE_SOURCE'; text: string; origin?: SourceOrigin }
  | { type: 'SET_TITLE'; title: string }
  | { type: 'SELECT_POINT'; pointId: string | null }
  | { type: 'SET_FILTER'; filter: StatusFilter }
  | { type: 'ADD_MANUAL_POINT'; label: string; kind: Point['kind']; owner: Point['owner']; reason: string }
  | { type: 'UPDATE_POINT'; pointId: string; nextText: string; owner?: Point['owner'] }
  | { type: 'REMOVE_POINT'; pointId: string }
  | { type: 'RESTORE_POINT'; pointId: string }
  | { type: 'SAVE_EDIT'; targetId: string; nextText: string; changeKind?: Edit['changeKind'] }
  | { type: 'UNDO' }
  | { type: 'TOGGLE_TASK'; taskId: string }
  | { type: 'EDIT_QUESTION'; decisionId: string; text: string }
  | { type: 'SET_QUESTION_GREETING'; greeting: string }
  | { type: 'ADD_QUESTION'; decisionId: string }
  | { type: 'ADD_CUSTOM_QUESTION'; prompt: string }
  | { type: 'REMOVE_QUESTION'; decisionId: string }
  | { type: 'REORDER_QUESTION'; decisionId: string; direction: 'up' | 'down' }
  | { type: 'REVIEW_REPLY'; decisionId: string; replyText: string; prediction: string; comparison: ManualReply['comparison'] }
  | { type: 'ACCEPT_PROPOSAL_AS_WORDING'; editId: string }
  | { type: 'SET_PRIVATE_NOTES'; notes: string }
  | { type: 'SNAPSHOT'; sessionId: string; terms: AgreementTerms; digest: string | null }
  | { type: 'ACKNOWLEDGE_SNAPSHOT'; versionId: string }
  | { type: 'ADD_DELIVERY_ATTEMPT'; attempt: Omit<DeliveryAttempt, 'id' | 'attemptNumber' | 'createdAt'> }
  | { type: 'IMPORT_REVIEW'; session: Session }
  | { type: 'IMPORT_AGREEMENT'; agreement: AgreementVersion }
  | { type: 'SET_AI_SUGGESTIONS'; sessionId: string; sourceRevision: number; editRevision: number; suggestions: AppState['aiSuggestions'] }
  | { type: 'DISMISS_AI_SUGGESTION'; id: string }
  | { type: 'NOTIFY'; message: string; tone?: 'neutral' | 'success' | 'warning' }
  | { type: 'CLEAR_TOAST' }
  | { type: 'CLEAR' }

function pushUndo(stack: Session[], current: Session | null): Session[] {
  if (!current) return stack
  const clone: Session = structuredClone(current)
  return [...stack.slice(-(MAX_UNDO_ENTRIES - 1)), clone]
}

export function appReducer(state: AppState, action: AppAction): AppState {
  const deps = createDefaultDeps()
  switch (action.type) {
    case 'SET_INPUT':
      return {
        ...state,
        draftInput: action.text,
        draftOrigin: action.origin ?? state.draftOrigin,
      }

    case 'ANALYZE': {
      const result = analyzeRequest(action.text, action.origin ?? 'pasted', 1, deps)
      const session = createSessionFromResult(result, deps)
      return {
        ...state,
        draftInput: action.text,
        draftOrigin: action.origin ?? 'pasted',
        session,
        undoStack: [],
        aiSuggestions: [],
      }
    }

    case 'REPLACE_SOURCE': {
      const nextRev = (state.session?.sourceRevision ?? 0) + 1
      const result = analyzeRequest(action.text, action.origin ?? 'pasted', nextRev, deps)
      const fresh = createSessionFromResult(result, deps)
      if (state.session) {
        fresh.sources = [...state.session.sources, result.source]
        fresh.privateNotes = state.session.privateNotes
        fresh.agreementVersions = state.session.agreementVersions
        fresh.deliveryAttempts = state.session.deliveryAttempts
      }
      return {
        ...state,
        draftInput: action.text,
        draftOrigin: action.origin ?? 'pasted',
        session: fresh,
        undoStack: pushUndo(state.undoStack, state.session),
        aiSuggestions: [],
      }
    }

    case 'SET_TITLE': {
      if (!state.session) return state
      return {
        ...state,
        session: { ...state.session, title: action.title, editRevision: state.session.editRevision + 1 },
      }
    }

    case 'SELECT_POINT':
      if (!state.session) return state
      return {
        ...state,
        session: { ...state.session, selectedPointId: action.pointId },
      }

    case 'SET_FILTER':
      if (!state.session) return state
      return {
        ...state,
        session: { ...state.session, activeFilter: action.filter },
      }

    case 'ADD_MANUAL_POINT': {
      if (!state.session) return state
      const pt: Point = {
        id: deps.createId('pt'),
        kind: action.kind,
        label: action.label.trim(),
        status: 'unclear',
        spans: [],
        owner: action.owner,
        phase: null,
        polarity: action.kind === 'exclusion' ? 'negative' : 'positive',
        modality: action.kind === 'exclusion' ? 'negative' : 'uncertain',
        condition: null,
        quantity: null,
        unit: null,
        subject: 'manual',
        affectedIds: [],
        reason: action.reason.trim() || 'Added manually without a linked quote. Kept provisional until confirmed.',
        origin: 'manual',
      }
      const edit: Edit = {
        id: deps.createId('edt'),
        targetId: pt.id,
        priorText: '',
        nextText: pt.label,
        changeKind: 'add',
        evidenceIds: [],
        disposition: 'proposal',
        at: deps.now(),
        warning: 'Added manually without source span. Kept as an unverified proposal until supported.',
      }
      return {
        ...state,
        undoStack: pushUndo(state.undoStack, state.session),
        session: {
          ...state.session,
          editRevision: state.session.editRevision + 1,
          points: [...state.session.points, pt],
          edits: [...state.session.edits, edit],
          selectedPointId: pt.id,
        },
      }
    }

    case 'UPDATE_POINT': {
      if (!state.session) return state
      const target = state.session.points.find((p) => p.id === action.pointId) ?? null
      const latestSource = selectCurrentSource(state.session)
      if (!target || !latestSource) return state
      const check = verifyEditProposal(action.nextText, target, latestSource, 'modify')
      const ownerChange = action.owner && action.owner !== target.owner ? action.owner : null
      const edit: Edit = {
        id: deps.createId('edt'),
        targetId: target.id,
        priorText: target.label,
        nextText: ownerChange ? `${action.nextText} (proposed owner: ${ownerChange})` : action.nextText,
        changeKind: 'modify',
        evidenceIds: target.spans.length > 0 ? [target.id] : [],
        disposition: ownerChange ? 'proposal' : check.disposition,
        at: deps.now(),
        warning: ownerChange
          ? [check.warning, 'Responsibility owner changed manually; verify with client.'].filter(Boolean).join(' ')
          : check.warning,
      }
      const updatedTicks: Record<string, boolean> = Object.fromEntries(
        Object.entries(state.session.checklistTicks).filter(([key]) => key !== target.id),
      )
      return {
        ...state,
        undoStack: pushUndo(state.undoStack, state.session),
        session: {
          ...state.session,
          editRevision: state.session.editRevision + 1,
          edits: [...state.session.edits, edit],
          checklistTicks: updatedTicks,
        },
      }
    }

    case 'REMOVE_POINT': {
      if (!state.session) return state
      const target = state.session.points.find((p) => p.id === action.pointId) ?? null
      const latestSource = selectCurrentSource(state.session)
      if (!target || !latestSource) return state
      const check = verifyEditProposal('', target, latestSource, 'omit')
      const edit: Edit = {
        id: deps.createId('edt'),
        targetId: target.id,
        priorText: target.label,
        nextText: '',
        changeKind: 'omit',
        evidenceIds: target.spans.length > 0 ? [target.id] : [],
        disposition: 'omitted',
        at: deps.now(),
        warning: check.warning,
      }
      return {
        ...state,
        undoStack: pushUndo(state.undoStack, state.session),
        session: {
          ...state.session,
          editRevision: state.session.editRevision + 1,
          edits: [...state.session.edits, edit],
        },
      }
    }

    case 'RESTORE_POINT': {
      if (!state.session) return state
      return {
        ...state,
        undoStack: pushUndo(state.undoStack, state.session),
        session: {
          ...state.session,
          editRevision: state.session.editRevision + 1,
          edits: state.session.edits.filter(
            (e) => !(e.targetId === action.pointId && e.disposition === 'omitted'),
          ),
        },
      }
    }

    case 'SAVE_EDIT': {
      if (!state.session) return state
      const latestSource = selectCurrentSource(state.session)
      if (!latestSource) return state
      const target = state.session.points.find((p) => p.id === action.targetId) ?? null
      const kind = action.changeKind ?? (target ? 'modify' : 'add')
      const check = verifyEditProposal(action.nextText, target, latestSource, kind)
      const edit: Edit = {
        id: deps.createId('edt'),
        targetId: action.targetId,
        priorText: target?.label ?? '',
        nextText: action.nextText.trim(),
        changeKind: kind,
        evidenceIds: target && target.spans.length > 0 ? [target.id] : [],
        disposition: check.disposition,
        at: deps.now(),
        warning: check.warning,
      }
      return {
        ...state,
        undoStack: pushUndo(state.undoStack, state.session),
        session: {
          ...state.session,
          editRevision: state.session.editRevision + 1,
          edits: [...state.session.edits, edit],
        },
      }
    }

    case 'UNDO': {
      if (state.undoStack.length === 0) return state
      const previous = state.undoStack[state.undoStack.length - 1] as Session
      return {
        ...state,
        session: previous,
        undoStack: state.undoStack.slice(0, -1),
      }
    }

    case 'TOGGLE_TASK': {
      if (!state.session) return state
      const next = !state.session.checklistTicks[action.taskId]
      return {
        ...state,
        session: {
          ...state.session,
          checklistTicks: { ...state.session.checklistTicks, [action.taskId]: next },
        },
      }
    }

    case 'EDIT_QUESTION': {
      if (!state.session) return state
      return {
        ...state,
        session: {
          ...state.session,
          editRevision: state.session.editRevision + 1,
          questionOverrides: { ...state.session.questionOverrides, [action.decisionId]: action.text },
        },
      }
    }

    case 'SET_QUESTION_GREETING': {
      if (!state.session) return state
      return {
        ...state,
        session: {
          ...state.session,
          editRevision: state.session.editRevision + 1,
          questionGreeting: action.greeting,
        },
      }
    }

    case 'ADD_QUESTION': {
      if (!state.session) return state
      if (state.session.selectedQuestionIds.includes(action.decisionId)) return state
      return {
        ...state,
        session: {
          ...state.session,
          selectedQuestionIds: [...state.session.selectedQuestionIds, action.decisionId],
        },
      }
    }

    case 'ADD_CUSTOM_QUESTION': {
      if (!state.session || !action.prompt.trim()) return state
      const custom: Decision = {
        id: deps.createId('dec'),
        field: `custom.${deps.createId('q')}`,
        pointIds: [],
        affectedTaskIds: [],
        prompt: action.prompt.trim(),
        privateReason: 'Custom question added by reviewer.',
        priorityTier: 4,
        sourceOrder: state.session.decisions.length,
        applicable: true,
        exampleKind: null,
        responseIds: [],
      }
      return {
        ...state,
        session: {
          ...state.session,
          decisions: [...state.session.decisions, custom],
          selectedQuestionIds: [...state.session.selectedQuestionIds, custom.id],
        },
      }
    }

    case 'REMOVE_QUESTION': {
      if (!state.session) return state
      return {
        ...state,
        session: {
          ...state.session,
          selectedQuestionIds: state.session.selectedQuestionIds.filter((id) => id !== action.decisionId),
        },
      }
    }

    case 'REORDER_QUESTION': {
      if (!state.session) return state
      const ids = [...state.session.selectedQuestionIds]
      const index = ids.indexOf(action.decisionId)
      if (index === -1) return state
      const targetIndex = action.direction === 'up' ? index - 1 : index + 1
      if (targetIndex < 0 || targetIndex >= ids.length) return state
      const temp = ids[index] as string
      ids[index] = ids[targetIndex] as string
      ids[targetIndex] = temp
      return {
        ...state,
        session: { ...state.session, selectedQuestionIds: ids },
      }
    }

    case 'REVIEW_REPLY': {
      if (!state.session) return state
      const replySource = {
        id: deps.createId('src'),
        revision: state.session.sourceRevision + 1,
        origin: 'manualReply' as const,
        raw: action.replyText,
        createdAt: deps.now(),
      }
      const reply: ManualReply = {
        id: deps.createId('rep'),
        decisionId: action.decisionId,
        sourceId: replySource.id,
        text: action.replyText,
        prediction: action.prediction,
        comparison: action.comparison,
        origin: 'Entered by reviewer',
        createdAt: deps.now(),
      }
      return {
        ...state,
        undoStack: pushUndo(state.undoStack, state.session),
        session: {
          ...state.session,
          sources: [...state.session.sources, replySource],
          manualReplies: [...state.session.manualReplies, reply],
          decisions: state.session.decisions.map((d) =>
            d.id === action.decisionId ? { ...d, responseIds: [...d.responseIds, reply.id] } : d,
          ),
        },
      }
    }

    case 'ACCEPT_PROPOSAL_AS_WORDING': {
      if (!state.session) return state
      return {
        ...state,
        undoStack: pushUndo(state.undoStack, state.session),
        session: {
          ...state.session,
          editRevision: state.session.editRevision + 1,
          edits: state.session.edits.map((e) =>
            e.id === action.editId ? { ...e, disposition: 'reviewedWording', warning: null } : e,
          ),
        },
      }
    }

    case 'SET_PRIVATE_NOTES': {
      if (!state.session) return state
      return {
        ...state,
        session: { ...state.session, privateNotes: action.notes },
      }
    }

    case 'SNAPSHOT': {
      if (state.session?.id !== action.sessionId) return state
      const latest = state.session.agreementVersions[state.session.agreementVersions.length - 1]
      const { builderTasks, clientInputs, exclusions } = projectSession(state.session)
      const included = new Set([...builderTasks, ...clientInputs, ...exclusions].flatMap((line) => line.supportingIds))
      const excerpts = state.session.points.filter((point) => included.has(point.id))
        .flatMap((point) => {
          const span = point.spans.find((item) => item.exact.length <= 500)
          return span ? [{ id: point.id, label: point.label, exact: span.exact }] : []
        })
        .slice(0, 60)
      const version: AgreementVersion = {
        id: deps.createId('agr'),
        versionNumber: (latest?.versionNumber ?? 0) + 1,
        parentVersionId: latest?.id ?? null,
        status: 'proposed',
        createdAt: deps.now(),
        digest: action.digest,
        terms: structuredClone(action.terms),
        evidenceRefs: excerpts.map((excerpt) => excerpt.id),
        supportingExcerpts: excerpts,
        acknowledgedAt: null,
      }
      return {
        ...state,
        session: {
          ...state.session,
          agreementVersions: [...state.session.agreementVersions, version],
        },
      }
    }

    case 'ACKNOWLEDGE_SNAPSHOT': {
      if (!state.session) return state
      return {
        ...state,
        session: {
          ...state.session,
          agreementVersions: state.session.agreementVersions.map((v) =>
            v.id === action.versionId
              ? { ...v, status: 'acknowledged_manual', acknowledgedAt: deps.now() }
              : v,
          ),
        },
      }
    }

    case 'ADD_DELIVERY_ATTEMPT': {
      if (!state.session) return state
      const priorForVersion = state.session.deliveryAttempts.filter(
        (a) => a.agreementVersionId === action.attempt.agreementVersionId,
      )
      const record: DeliveryAttempt = {
        ...action.attempt,
        id: deps.createId('del'),
        attemptNumber: priorForVersion.length + 1,
        createdAt: deps.now(),
      }
      return {
        ...state,
        session: {
          ...state.session,
          deliveryAttempts: [...state.session.deliveryAttempts, record],
        },
      }
    }

    case 'IMPORT_REVIEW': {
      const latestSource = action.session.sources.find(
        (source) => source.origin !== 'manualReply' && source.revision === action.session.sourceRevision,
      )
      return {
        ...state,
        draftInput: latestSource?.raw ?? '',
        draftOrigin: latestSource?.origin ?? 'pasted',
        session: action.session,
        undoStack: [],
        aiSuggestions: [],
      }
    }

    case 'IMPORT_AGREEMENT': {
      const empty = createSessionFromResult(analyzeRequest('', 'pasted', 1, deps), deps)
      return {
        ...initialAppState,
        session: {
          ...empty,
          title: action.agreement.terms.title,
          sources: [],
          points: [],
          decisions: [],
          selectedQuestionIds: [],
          selectedPointId: null,
          agreementVersions: [action.agreement],
        },
      }
    }

    case 'SET_AI_SUGGESTIONS':
      if (state.session?.id !== action.sessionId || state.session.sourceRevision !== action.sourceRevision || state.session.editRevision !== action.editRevision) {
        return state
      }
      return { ...state, aiSuggestions: action.suggestions }

    case 'DISMISS_AI_SUGGESTION':
      return {
        ...state,
        aiSuggestions: state.aiSuggestions.filter((s) => s.id !== action.id),
      }

    case 'NOTIFY':
      return {
        ...state,
        toast: { id: Date.now(), message: action.message, tone: action.tone ?? 'neutral' },
      }

    case 'CLEAR_TOAST':
      return { ...state, toast: null }

    case 'CLEAR':
      return { ...initialAppState }

    default:
      return state
  }
}
