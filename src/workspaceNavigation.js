import {categories} from './data';

// Each factory call creates a fresh hierarchy, including nested children.
function cobTemplate() {
 return [
  {name:'COB / C&D',items:[
    {name:'Pre Audit',items:[
      {name:'Validation',items:[
        {name:'Member Validation',items:[
          {name:'CMS',items:[
            {name:'CMS Validation'},
            {name:'CMS Auto Validation'},
            {name:'CMS Negative Validation'},
            {name:'CMS Re-Validate'}
          ]},
          {name:'Commercial',items:[
            {name:'Commercial Validation'},
            {name:'Commercial Auto Validation'},
            {name:'Commercial Negative Validation'},
            {name:'Commercial Re-Validate'}
          ]}
        ]},
        {name:'EGS Validation'}
      ]}
    ]},
    {name:'Audit',items:[
      {name:'Member Identification',items:[
        {name:'Positive CMS Validation'},
        {name:'Positive COM Validation'}
      ]},
      {name:'Selection',items:[
        {name:'Open/Case Hits',items:[
          {name:'Retro Term'},
          {name:'Dups',items:categories.slice(0,3).map(name=>({name,count:{'Pure Dup':3,'Diff Billed / Diff Paid':20,'Corrected Billing':4}[name]}))},
          {name:'Contract Compliance'},
          {name:'Anomaly Detection'}
        ]},
        {name:'Closed',count:12},
        {name:'Interim Refund',count:18},
        {name:'Refund',count:35},
        {name:'Research',count:25,items:[{name:'Awaiting - Selection',count:6},{name:'Pending - Selection',count:5}]}
      ]},
      {name:'QA',items:[
        {name:'Quality Assurance',items:[
          {name:'QA Pending',count:15},{name:'QA Resubmit',count:10},
          {name:'QA Research',count:16},{name:'QA Denied',count:8},
          {name:'QA Approved',count:15},{name:'QA Denied-Closed',count:19},
          {name:'QA Research-Closed',count:20}
        ]}
      ]}
    ]},
    {name:'Submitted',items:[
      {name:'Payer',items:[
        {name:'WIP',items:[
          {name:'APA',count:15},
          {name:'DREQ 1 Resubmit',count:5},
          {name:'DREQ 2 Resubmit',count:8},
          {name:'Alivia Research Resubmit',count:10},
          {name:'Selection File',items:[
            {name:'Research-Selection',count:8},
            {name:'Rebutted-Selection',count:3},
            {name:'Authorized-Selection',count:5}
          ]},
          {name:'Sign Off',items:[
            {name:'Awaiting - Sign Off',count:8},
            {name:'Pending - Sign Off',count:4},
            {name:'Rebutted - Sign Off',count:4},
            {name:'Sent - Sign Off',count:6},
            {name:'Authorized - Sign Off',count:6},
            {name:'Awaiting - Sign Off 2',count:6},
            {name:'Pending - Sign Off 2',count:4},
            {name:'Rebutted - Sign Off 2'}
          ]}
        ]},
        {name:'Denial Mgmt'},
        {name:'Research'}
      ]}
    ]}
  ]},
  ...['Pharmacy','NEMT','DRG Validation','BH','Hospice'].map(name=>({name,items:[{name:'Pre Audit'},{name:'Audit'},{name:'Submitted'}]}))
];
}

function dataMiningTree() {
  // Reuse unchanged subtrees from a private copy, never from another workspace.
  const root = cobTemplate()[0];
  const child = (parent, name) => parent.items.find(node => node.name === name);
  const audit = child(root, 'Audit');
  const selection = child(audit, 'Selection');
  for (const name of ['Interim Refund', 'Refund', 'Research']) {
    child(selection, name).stage = name;
  }
  child(selection, 'Closed').stage = 'NC-Closed';
  const qa = child(child(audit, 'QA'), 'Quality Assurance');
  for (const name of ['QA Pending','QA Approved']) child(qa,name).stage = name;
  const hits = child(selection, 'Open/Case Hits');
  hits.matches = () => true;
  const dups = child(hits, 'Dups');
  dups.items = ['Pure Dup', 'Diff Billed / Diff Paid', 'Corrected Billing'].map(name => child(dups, name));
  for (const item of dups.items) item.matches = claim => claim.category === item.name;
  dups.matches = claim => dups.items.some(item => item.matches(claim));
  const overpaid = claim => Number(claim.paid) > Number(claim.billed);
  hits.items = [
    dups,
    {name: 'Contract Compliance', matches: claim => claim.category === 'Contract Compliance' || overpaid(claim), breadcrumb: ['Contract Compliance'], items: [
      {name: 'Paid Greater Than Billed', breadcrumb: ['Contract Compliance', 'Paid Greater Than Billed'], matches: overpaid},
    ]},
  ];
  return [
    {name: 'Pre-Audit'},
    {name: 'Audit', items: [selection, child(audit, 'QA')]},
    child(root, 'Submitted'),
  ];
}

export const identificationQueues = ['Positive CMS Validation', 'Positive COM Validation'];
const stageByName = {
  Closed: 'NC-Closed', Refund: 'NC-Findings', Research: 'NC-Hold',
  'QA Pending': 'QA Pending', 'QA Approved': 'QA Approved',
};
const defaultQueue = 'Diff Billed / Diff Paid';
export const configurations = {
  'Non-Clinical (Data Mining)': {
    tree: dataMiningTree(), defaultQueue,
    migratePath: path => path.replace(/^COB \/ C&D > /, '').replace(/^Pre Audit$/, 'Pre-Audit'),
  },
  DRG: {tree: cobTemplate(), defaultQueue},
  COB: {tree: cobTemplate(), defaultQueue: 'Positive CMS Validation'},
  FWA: {tree: cobTemplate(), defaultQueue},
  'DRG Readmission': {tree: cobTemplate(), defaultQueue},
  IBR: {tree: cobTemplate(), defaultQueue},
};

export function workspaceNavigation(solution) {
  const config = configurations[solution] ?? configurations['Non-Clinical (Data Mining)'];
  const paths = new Map();
  function index(nodes, parents = []) {
    return nodes.map(node => {
      const labels = [...parents, node.name];
      const path = labels.join(' > ');
      const entry = {...node, path, labels};
      paths.set(path, entry);
      if (node.items) entry.items = index(node.items, labels);
      return entry;
    });
  }
  const nodes = index(config.tree);
  const entries = [...paths.values()];
  const find = name => entries.find(node => node.name === name);
  const start = find(config.defaultQueue);
  const expanded = start.labels.slice(1).map((_, i) => start.labels.slice(0, i + 1).join(' > '));
  const defaults = {queue: start.name, activePath: start.path, expanded};
  function restore(saved) {
    const queue = find(saved.queue);
    if (!queue) return config.migratePath ? {...defaults, stage: 'NC-Pending'} : defaults;
    const migrate = path => config.migratePath && typeof path === 'string' ? config.migratePath(path) : path;
    const active = paths.get(migrate(saved.activePath)) ?? queue;
    const previous = Array.isArray(saved.expanded) ? saved.expanded.map(migrate) : saved.expanded;
    // Legacy workspaces stored bare labels instead of full paths.
    const open = !Array.isArray(previous) ? expanded :
      previous.every(x => typeof x === 'string' && !x.includes(' > '))
        ? entries.filter(n => n.items?.length && previous.includes(n.name)).map(n => n.path)
        : previous.filter(path => paths.get(path)?.items?.length);
    return {queue: queue.name, activePath: active.path, expanded: open};
  }
  function select(node, currentQueue, intakeQueues) {
    const {name, path} = node;
    const target = {module: 'Claims', activePath: path, claimId: null, page: 1, selected: []};
    if (intakeQueues.includes(name) || identificationQueues.includes(name)) {
      return {...target, queue: name};
    }
    if (node.matches || categories.includes(name)) return {...target, queue: name, stage: 'NC-Pending'};
    const stage = node.stage ?? stageByName[name];
    if (stage) {
      const queue = categories.includes(currentQueue) || find(currentQueue)?.matches ? currentQueue : defaultQueue;
      return {...target, queue, stage};
    }
    // Structural nodes have no data route. Keep the last connected queue.
    return {activePath: path, module: 'Claims'};
  }
  return {nodes, paths, defaults, restore, select, find};
}
