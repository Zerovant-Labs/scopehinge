import { formatClientMessage } from './questions.ts'
import type { ProjectedLine, Projection, Session } from './types.ts'

export function projectSession(session: Session): Projection {
  const latestSource = session.sources[session.sources.length - 1]
  const omittedTargets = new Set([
    ...session.edits.filter((e) => e.disposition === 'omitted').map((e) => e.targetId),
    ...(session.applications ?? []).flatMap((a) => a.supersededPointIds),
  ])
  const latestEditByTarget = new Map<string, (typeof session.edits)[number]>()
  for (const edit of session.edits) {
    latestEditByTarget.set(edit.targetId, edit)
  }

  const builderTasks: ProjectedLine[] = []
  const clientInputs: ProjectedLine[] = []
  const constraints: ProjectedLine[] = []
  const exclusions: ProjectedLine[] = []
  const laterWork: ProjectedLine[] = []
  const openItems: ProjectedLine[] = []
  const proposals: ProjectedLine[] = []
  const calculations: ProjectedLine[] = []
  const warnings: string[] = []

  for (const edit of session.edits) {
    if (edit.warning) {
      warnings.push(edit.warning)
    }
    if (edit.disposition === 'proposal' && edit.changeKind !== 'omit') {
      proposals.push({
        id: edit.id,
        text: edit.nextText,
        supportingIds: edit.evidenceIds,
        kind: 'proposal',
      })
    } else if (edit.disposition === 'omitted') {
      proposals.push({
        id: edit.id,
        text: `Proposed omission: ${edit.priorText}`,
        supportingIds: edit.evidenceIds,
        kind: 'proposal',
      })
    }
  }

  for (const pt of session.points) {
    const omitted = omittedTargets.has(pt.id)
    const edit = latestEditByTarget.get(pt.id)
    const text = edit && edit.disposition === 'reviewedWording' ? edit.nextText : pt.label

    if (omitted) continue

    if (pt.phase === 'later' && pt.polarity === 'positive') {
      laterWork.push({
        id: pt.id,
        text: pt.status === 'unclear' ? `${text} (tentative)` : text,
        supportingIds: [pt.id],
        kind: 'later',
      })
      continue
    }

    if (pt.polarity === 'negative' || pt.kind === 'exclusion') {
      if (pt.status === 'confirmed') {
        exclusions.push({
          id: pt.id,
          text,
          supportingIds: [pt.id],
          kind: 'exclusion',
        })
      } else {
        openItems.push({
          id: pt.id,
          text: `${text} — ${pt.reason}`,
          supportingIds: [pt.id],
          kind: 'open',
        })
      }
      continue
    }

    if (pt.status === 'unclear' || pt.status === 'missing') {
      openItems.push({
        id: pt.id,
        text: pt.reason ? `${text} (${pt.status})` : text,
        supportingIds: [pt.id],
        kind: 'open',
      })
      continue
    }

    if (pt.kind === 'input') {
      if (pt.owner === 'client') {
        clientInputs.push({
          id: pt.id,
          text,
          supportingIds: [pt.id],
          kind: 'input',
        })
      } else {
        builderTasks.push({
          id: pt.id,
          text,
          supportingIds: [pt.id],
          checked: Boolean(session.checklistTicks[pt.id]),
          kind: 'scope',
        })
      }
      continue
    }

    if (pt.subject === 'web.pages' && pt.status === 'confirmed') {
      builderTasks.push({
        id: pt.id,
        text,
        supportingIds: [pt.id],
        checked: Boolean(session.checklistTicks[pt.id]),
        kind: 'scope',
      })
      continue
    }

    if (pt.kind === 'date' || pt.kind === 'constraint') {
      constraints.push({
        id: pt.id,
        text,
        supportingIds: [pt.id],
        kind: 'constraint',
      })
      continue
    }

    if (pt.kind === 'task' && pt.status === 'confirmed') {
      builderTasks.push({
        id: pt.id,
        text,
        supportingIds: [pt.id],
        checked: Boolean(session.checklistTicks[pt.id]),
        kind: 'scope',
      })
    }
  }

  for (const calc of session.calculations) {
    if (calc.supportingPointIds.some((id) => omittedTargets.has(id))) continue
    calculations.push({
      id: calc.id,
      text: `${calc.result} ${calc.unit} (${calc.expression})`,
      supportingIds: calc.supportingPointIds,
      kind: 'calculation',
    })
  }

  const selectedQuestions = session.selectedQuestionIds
    .map((id) => session.decisions.find((d) => d.id === id))
    .filter((d): d is NonNullable<typeof d> => d !== undefined && d.applicable)
    .map((d) => ({
      id: d.id,
      text: session.questionOverrides[d.id] ?? d.prompt,
      privateReason: d.privateReason,
      exampleKind: d.exampleKind,
    }))

  const selectedMessage = formatClientMessage(session.questionGreeting, selectedQuestions)

  const title = session.title.trim() || 'Project review'
  const overview = latestSource
    ? builderTasks.length > 0
      ? `Draft scope based on client request (${builderTasks.length} confirmed builder task${builderTasks.length === 1 ? '' : 's'}, ${openItems.length} open item${openItems.length === 1 ? '' : 's'}).`
      : 'No confirmed build scope yet. Clarify what work is requested before quoting.'
    : 'No request loaded yet.'

  const sections: string[] = [title, '', 'Overview', overview]
  if (builderTasks.length > 0) {
    sections.push('', 'Confirmed scope', ...builderTasks.map((l) => `- ${l.text}`))
  }
  if (calculations.length > 0) {
    sections.push('', 'Derived quantities', ...calculations.map((l) => `- ${l.text}`))
  }
  if (clientInputs.length > 0) {
    sections.push('', 'Client inputs', ...clientInputs.map((l) => `- ${l.text}`))
  }
  if (constraints.length > 0) {
    sections.push('', 'Constraints and dates', ...constraints.map((l) => `- ${l.text}`))
  }
  if (exclusions.length > 0) {
    sections.push('', 'Excluded at launch', ...exclusions.map((l) => `- ${l.text}`))
  }
  if (laterWork.length > 0) {
    sections.push('', 'Later work', ...laterWork.map((l) => `- ${l.text}`))
  }
  if (openItems.length > 0) {
    sections.push('', 'To be confirmed', ...openItems.map((l) => `- ${l.text}`))
  }
  if (proposals.length > 0) {
    sections.push('', 'Reviewer proposals (unverified)', ...proposals.map((l) => `- ${l.text}`))
  }

  const briefText = sections.join('\n')
  const checklistText =
    builderTasks.length > 0
      ? builderTasks.map((t) => `[${t.checked ? 'x' : ' '}] ${t.text}`).join('\n')
      : 'No confirmed builder tasks yet.'

  return {
    title,
    overview,
    builderTasks,
    clientInputs,
    constraints,
    exclusions,
    laterWork,
    calculations,
    openItems,
    proposals,
    warnings,
    selectedQuestions,
    selectedMessage,
    briefText,
    checklistText,
  }
}
