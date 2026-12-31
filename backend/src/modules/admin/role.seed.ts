import { MODULES, PERMISSIONS } from './permissions.js';

/**
 * Role catalogue seed.
 *
 * Lives here rather than in scripts/seed.ts because the roles are not only
 * seeded once - the app syncs them on every boot so that a role added by an
 * operator to the codebase shows up without a manual seed run. See
 * seed-sync.ts.
 *
 * Roles per PDF requirements:
 *   - CRM Head (Super Admin): full access, user management, lead assignment, target setting
 *   - Department Head: access to department projects, payment tracking, team monitoring
 *   - Relationship Manager: only assigned leads/deals/follow-ups
 *   - Accounts Team: payment module, invoices, collections, payment milestones
 */

export interface RoleSeed {
  name: string;
  label: string;
  description: string;
  projectScopeAll: boolean;
  approvalLimit: number;
  permissions: string[];
}

/** Core CRM modules (non-admin) for constructing permission arrays. */
const CRM_MODULES = MODULES.filter((m) => m !== 'admin') as string[];

/** View access to all CRM modules. */
const VIEW_ALL = [...CRM_MODULES.map((m) => `${m}:view`)];

export const ROLES: RoleSeed[] = [
  {
    name: 'superadmin',
    label: 'CRM Head',
    description: 'Full access: create, edit, delete, assign, approve. Manages leads, users, roles, targets. The CRM Administrator / CRM Head.',
    projectScopeAll: true,
    approvalLimit: Number.MAX_SAFE_INTEGER,
    permissions: PERMISSIONS,
  },
  {
    name: 'departmenthead',
    label: 'Department Head',
    description: 'Access to department projects, client communication, payment tracking, team monitoring. No user management.',
    projectScopeAll: true,
    approvalLimit: Number.MAX_SAFE_INTEGER,
    permissions: [
      ...VIEW_ALL,
      'project:create', 'project:update',
      'client:create', 'client:update',
      'contact:create', 'contact:update',
      'contract:create', 'contract:update',
      'invoice:view', 'invoice:update',
      'payment:view', 'payment:create', 'payment:update', 'payment:approve',
      'communication:create', 'communication:update',
      'note:create', 'note:update',
      'calendar:create', 'calendar:update',
      'document:view', 'document:create', 'document:update',
      'payment_milestone:view', 'payment_milestone:create', 'payment_milestone:update',
      'project_document:view', 'project_document:create', 'project_document:update',
      'deletion_request:view', 'deletion_request:approve',
      'target:view', 'target:create', 'target:update',
    ],
  },
  {
    name: 'relationshipmanager',
    label: 'Relationship Manager',
    description: 'Access only to assigned leads, assigned deals, follow-up activities, and own communications.',
    projectScopeAll: false,
    approvalLimit: 0,
    permissions: [
      'lead:view', 'lead:create', 'lead:update',
      'deal:view', 'deal:create', 'deal:update',
      'client:view',
      'contact:view',
      'communication:view', 'communication:create', 'communication:update',
      'note:view', 'note:create', 'note:update',
      'calendar:view', 'calendar:create', 'calendar:update',
      'project:view',
      'document:view',
      'payment_milestone:view',
      'project_document:view',
      'target:view',
      'crm:view',
    ],
  },
  {
    name: 'saleshead',
    label: 'Sales Head',
    description: 'Owns the full pipeline: leads through collection. Approves deals, contracts, proposals and invoices without limit.',
    projectScopeAll: true,
    approvalLimit: Number.MAX_SAFE_INTEGER,
    permissions: [
      ...VIEW_ALL,
      'lead:create', 'lead:update', 'lead:approve',
      'deal:create', 'deal:update', 'deal:approve',
      'tender:create', 'tender:update',
      'quotation:create', 'quotation:update',
      'proposal:create', 'proposal:update',
      'contract:create', 'contract:update', 'contract:approve',
      'invoice:create', 'invoice:update', 'invoice:approve',
      'payment:create', 'payment:update', 'payment:approve',
      'recurring:create', 'recurring:update',
      'complaint:create', 'complaint:update',
      'communication:create', 'communication:update',
      'note:create', 'note:update',
      'calendar:create', 'calendar:update',
      'payment_milestone:view', 'payment_milestone:create', 'payment_milestone:update',
      'project_document:view', 'project_document:create', 'project_document:update',
      'deletion_request:view',
      'target:view', 'target:create', 'target:update',
    ],
  },
  {
    name: 'salesengineer',
    label: 'Sales Engineer',
    description: 'Runs their own territory: raises leads, deals, proposals, tenders and notes. Reads every register; edits the rows they own.',
    projectScopeAll: true,
    approvalLimit: 0,
    permissions: [
      ...VIEW_ALL,
      'lead:create', 'lead:update',
      'deal:create', 'deal:update',
      'tender:create', 'tender:update',
      'quotation:create', 'quotation:update',
      'proposal:create', 'proposal:update',
      'complaint:create', 'complaint:update',
      'communication:create', 'communication:update',
      'note:create', 'note:update',
      'calendar:create', 'calendar:update',
    ],
  },
  {
    name: 'accountmanager',
    label: 'Account Manager',
    description: 'Owns existing-client work: clients, contacts, contracts, invoices, payments, recurring, SLAs, account plans, renewals and campaigns. Read access to the pipeline.',
    projectScopeAll: true,
    approvalLimit: 0,
    permissions: [
      ...VIEW_ALL,
      'client:create', 'client:update',
      'contact:create', 'contact:update',
      'project:create', 'project:update',
      'contract:create', 'contract:update',
      'invoice:create', 'invoice:update',
      'payment:create', 'payment:update',
      'recurring:create', 'recurring:update',
      'sla:create', 'sla:update',
      'accountplan:create', 'accountplan:update',
      'renewal:create', 'renewal:update',
      'campaign:create', 'campaign:update',
      'complaint:create', 'complaint:update',
      'communication:create', 'communication:update',
      'note:create', 'note:update',
      'calendar:create', 'calendar:update',
    ],
  },
  {
    name: 'finance',
    label: 'Accounts Team',
    description: 'Chases collection: invoices, payments, payment milestones and recurring plans. Read-only elsewhere. No deletion rights.',
    projectScopeAll: true,
    approvalLimit: 0,
    permissions: [
      ...VIEW_ALL,
      'invoice:create', 'invoice:update', 'invoice:approve',
      'payment:create', 'payment:update', 'payment:approve',
      'recurring:create', 'recurring:update',
      'payment_milestone:view', 'payment_milestone:create', 'payment_milestone:update',
      'project_document:view',
      'communication:view',
    ],
  },
  {
    name: 'ceo',
    label: 'CEO',
    description: 'Sees everything in the CRM. Approves without limit.',
    projectScopeAll: true,
    approvalLimit: Number.MAX_SAFE_INTEGER,
    permissions: PERMISSIONS.filter((p) => !p.startsWith('admin:delete')),
  },
  // ---- ERP-parity roles -------------------------------------------------
  // Ported from KEC-ERP so the CRM and ERP share one role catalogue and the
  // same user logins. The delivery/operational modules (engineering, boq,
  // dms, she, …) do not exist in the CRM, so each role's permissions are
  // translated onto the closest CRM sales modules. The module:action shape is
  // what the role validator checks; membership in CRM_MODULES is not enforced
  // on these seed paths, but every key below is a real CRM module.
  {
    name: 'clientengineer',
    label: 'Client Engineer',
    description: 'ERP parity. Client technical reviewer: project, milestones, documents and notes on own projects only.',
    projectScopeAll: false,
    approvalLimit: 0,
    permissions: [
      'project:view',
      'payment_milestone:view',
      'project_document:view',
      'note:view',
      'calendar:view',
    ],
  },
  {
    name: 'clientmgmt',
    label: 'Client Management',
    description: 'ERP parity. Client final sanction: reads the commercial position of own projects (contract, invoice, payment, milestones).',
    projectScopeAll: false,
    approvalLimit: 0,
    permissions: [
      'project:view',
      'contract:view',
      'invoice:view',
      'payment:view',
      'payment_milestone:view',
      'project_document:view',
    ],
  },
  {
    name: 'pmcdirector',
    label: 'PMC Project Director',
    description: 'ERP parity. Branch head: broad read, contract/invoice/payment management and approvals, high approval limit. No user management.',
    projectScopeAll: false,
    approvalLimit: 20_000_000,
    permissions: [
      ...VIEW_ALL,
      'project:create', 'project:update',
      'contract:create', 'contract:update', 'contract:approve',
      'invoice:create', 'invoice:update', 'invoice:approve',
      'payment:create', 'payment:update', 'payment:approve',
      'payment_milestone:view', 'payment_milestone:create', 'payment_milestone:update',
      'project_document:view', 'project_document:create', 'project_document:update',
      'ho_task:create', 'ho_task:update',
    ],
  },
  {
    name: 'projectmanager',
    label: 'Project Manager',
    description: 'ERP parity. Owns a project end to end: contracts, invoices, payments, SLAs and renewals; mid approval limit.',
    projectScopeAll: false,
    approvalLimit: 5_000_000,
    permissions: [
      ...VIEW_ALL,
      'project:update',
      'contract:create', 'contract:update',
      'invoice:create', 'invoice:update',
      'payment:create', 'payment:update',
      'sla:create', 'sla:update',
      'renewal:create', 'renewal:update',
      'payment_milestone:view', 'payment_milestone:create', 'payment_milestone:update',
      'project_document:view', 'project_document:create', 'project_document:update',
      'ho_task:update',
    ],
  },
  {
    name: 'siteengineer',
    label: 'Site Engineer',
    description: 'ERP parity. Field execution: logs notes, communications and follow-ups; reads every register.',
    projectScopeAll: true,
    approvalLimit: 0,
    permissions: [
      ...VIEW_ALL,
      'note:create', 'note:update',
      'communication:create', 'communication:update',
      'calendar:create', 'calendar:update',
      'complaint:create', 'complaint:update',
      'ho_task:update',
    ],
  },
  {
    name: 'projectengineer',
    label: 'Project Engineer',
    description: 'ERP parity. Technical reviewer between field and the PM: notes and documents on own projects.',
    projectScopeAll: false,
    approvalLimit: 0,
    permissions: [
      'project:view',
      'note:view', 'note:create', 'note:update',
      'communication:view',
      'project_document:view',
      'payment_milestone:view',
      'ho_task:view', 'ho_task:update',
    ],
  },
  {
    name: 'procurement',
    label: 'Procurement',
    description: 'ERP parity. Runs offers and document control; reads every register, edits quotations and project documents.',
    projectScopeAll: false,
    approvalLimit: 2_500_000,
    permissions: [
      ...VIEW_ALL,
      'quotation:view', 'quotation:create', 'quotation:update',
      'project_document:view', 'project_document:create', 'project_document:update',
      'ho_task:update',
    ],
  },
  {
    name: 'storekeeper',
    label: 'Store Keeper',
    description: 'ERP parity. Read-only on projects, documents and notes.',
    projectScopeAll: false,
    approvalLimit: 0,
    permissions: [
      'project:view',
      'project_document:view',
      'note:view',
      'ho_task:view', 'ho_task:update',
    ],
  },
  {
    name: 'commercialfinance',
    label: 'Commercial and Finance',
    description: 'ERP parity. Invoicing and collection: invoices, payments, recurring plans and payment milestones. Read-only elsewhere.',
    projectScopeAll: true,
    approvalLimit: 10_000_000,
    permissions: [
      ...VIEW_ALL,
      'invoice:create', 'invoice:update', 'invoice:approve',
      'payment:create', 'payment:update', 'payment:approve',
      'recurring:create', 'recurring:update',
      'payment_milestone:view', 'payment_milestone:create', 'payment_milestone:update',
      'project_document:view',
      'ho_task:update',
    ],
  },
  {
    name: 'compliance',
    label: 'Compliance and Documentation',
    description: 'ERP parity. Document control and notes; approves deletion requests. Read-only elsewhere.',
    projectScopeAll: true,
    approvalLimit: 0,
    permissions: [
      ...VIEW_ALL,
      'project_document:create', 'project_document:update',
      'note:create', 'note:update',
      'deletion_request:view', 'deletion_request:approve',
    ],
  },
  {
    name: 'hr',
    label: 'HR',
    description: 'ERP parity. Manages the sales-staff register (employees) and reads projects, notes and calendar.',
    projectScopeAll: true,
    approvalLimit: 0,
    permissions: [
      'employee:view', 'employee:create', 'employee:update',
      'project:view',
      'note:view',
      'calendar:view',
      'ho_task:view', 'ho_task:update',
    ],
  },
  {
    name: 'backoffice',
    label: 'General',
    description: 'ERP parity. Corporate layer: runs the pipeline, contracts, campaigns, staff and targets; medium approval limit.',
    projectScopeAll: true,
    approvalLimit: 2_000_000,
    permissions: [
      ...VIEW_ALL,
      'lead:create', 'lead:update',
      'contract:create', 'contract:update', 'contract:approve',
      'campaign:create', 'campaign:update',
      'employee:create', 'employee:update',
      'note:create', 'note:update',
      'calendar:create', 'calendar:update',
      'communication:create', 'communication:update',
      'target:view', 'target:create', 'target:update',
      'project:view',
      'ho_task:update',
    ],
  },
  {
    name: 'client',
    label: 'Client Representative',
    description: 'ERP parity. Client portal: overview, billing, and communications for own projects only.',
    projectScopeAll: false,
    approvalLimit: 0,
    permissions: [
      'project:view',
      'invoice:view',
      'payment:view',
      'note:view',
      'calendar:view',
      'communication:view',
    ],
  },
  {
    name: 'developer',
    label: 'Developer',
    description: 'Creates user accounts and approves logins. Reads every module. No write to business modules.',
    projectScopeAll: true,
    approvalLimit: 0,
    permissions: [
      ...MODULES.map((m) => `${m}:view`),
      'admin:view',
      'admin:create',
      'admin:update',
      'admin:approve',
    ],
  },
];
