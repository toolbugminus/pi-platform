import {label, statuses} from './data';
import {claimErrorCode} from './gridModel';

// Temporary reasons for transitions outside the four managed tables.
const sampleReasons = {
  'NC-Pending': [
    ['PN01', 'Reopen for review'],
    ['PN02', 'New information received'],
  ],
  'NC-Findings': [
    ['FN01', 'Duplicate billing identified'],
    ['FN02', 'Contract discrepancy identified'],
  ],
  'NC-Hold': [
    ['HD01', 'Awaiting provider response'],
    ['HD02', 'Awaiting internal review'],
  ],
  'NC-No Findings': [
    ['NF01', 'Payment verified'],
    ['NF02', 'Distinct services confirmed'],
  ],
  'QA Pending': [
    ['QP01', 'Request quality review'],
    ['QP02', 'Resubmit after correction'],
  ],
  'QA Approved': [
    ['QA01', 'Review validated'],
    ['QA02', 'Correction accepted'],
  ],
};

export const destinations = [...new Set(['NC-Closed', 'Interim Refund', 'Refund', 'Research', ...statuses])];

export function reasonsFor(stage, tables) {
  if (tables?.[stage]) {
    return tables[stage].filter(row=>row.active).map(({code,description})=>({code,description}));
  }
  return (sampleReasons[stage] ?? []).map(([code, description]) => ({code, description}));
}

export function applyDisposition(state, ids, stage, reason, notes, activePath) {
  const at = new Date().toLocaleString();
  const text = notes.trim();
  const event = {
    at, stage, reasonCode: reason.code, reasonDescription: reason.description,
    message: 'Changed status to ' + label(stage) + ': ' + reason.code + ' · ' + reason.description,
  };
  return {
    ...state,
    ...(state.module === 'Generated' ? {} : {stage, activePath}),
    selected: [], page: 1,
    claims: state.claims.map(c => ids.has(c.id) ? {
      ...c, stage, errorCode: claimErrorCode(stage, reason.code),
      statusReason: {...reason},
      notes: text ? [...c.notes, {text, at}] : c.notes,
      history: [event, ...c.history],
    } : c),
  };
}
