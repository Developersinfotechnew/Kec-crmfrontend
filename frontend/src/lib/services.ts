import { api, apiMultipart, setAccessToken } from './api';
import type {
  ClientUser,
  FileValue,
  RecordListPage,
  RecordRow,
  RecordType,
  RecordTypeVocabulary,
  SuiteCatalogue,
  WebhookConfig,
} from './types';

/**
 * CRM API client, on the same fetch pattern as the rest of the app.
 *
 * The access token lives in memory; the refresh token is an httpOnly cookie
 * on /api/auth. Every register read and write goes through the record engine,
 * so a screen never names a collection — it names a type key.
 */

/**
 * Uploads.
 *
 * A file is stored on the record as a descriptor. The bytes live elsewhere,
 * and `url` is a short-lived signed link that opens the document directly.
 */
export const uploads = {
  /**
   * `perm` is the full create permission for the register, e.g. `deal:create`.
   * The backend checks it against the caller's own permission set, so an
   * upload is only possible where the user can already create a row.
   */
  async upload(file: File, perm: string): Promise<FileValue> {
    const form = new FormData();
    form.append('file', file);
    return apiMultipart<FileValue>(`/uploads?perm=${encodeURIComponent(perm)}`, form);
  },
};

export const auth = {
  async login(email: string, password: string): Promise<ClientUser> {
    const data = await api<{ accessToken: string; user: ClientUser }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });

    setAccessToken(data.accessToken);
    return data.user;
  },

  async logout(): Promise<void> {
    await api('/auth/logout', { method: 'POST' });
    setAccessToken(null);
  },

  async me(): Promise<ClientUser> {
    const data = await api<{ user: ClientUser }>('/auth/me');
    return data.user;
  },
};

export const nav = {
  async catalogue(): Promise<SuiteCatalogue[]> {
    return api<SuiteCatalogue[]>('/nav');
  },
};

/**
 * Administration.
 *
 * Everything an admin creates before the pipeline can move lives here: people,
 * roles and the per-user module access that ties a person to a slice of the CRM.
 */
export const admin = {
  async users(): Promise<UserOption[]> {
    return api<UserOption[]>('/admin/users');
  },

  async createUser(body: {
    name: string;
    email: string;
    password: string;
    role: string;
  }): Promise<{ id: string; email: string }> {
    return api<{ id: string; email: string }>('/admin/users', { method: 'POST', body });
  },

  async updateUser(
    id: string,
    body: { name?: string; role?: string; isActive?: boolean },
  ): Promise<unknown> {
    return api(`/admin/users/${id}`, { method: 'PATCH', body });
  },

  async deleteUser(id: string): Promise<{ id: string }> {
    return api<{ id: string }>(`/admin/users/${id}`, { method: 'DELETE' });
  },

  /** Users waiting for admin approval. Gated on admin:approve. */
  async pendingUsers(): Promise<PendingUser[]> {
    return api<PendingUser[]>('/admin/users-pending');
  },

  async approveUser(id: string): Promise<{ id: string; approvalStatus: string }> {
    return api(`/admin/users/${id}/approve`, { method: 'POST' });
  },

  async rejectUser(id: string, reason: string): Promise<{ id: string }> {
    return api(`/admin/users/${id}/reject`, { method: 'POST', body: { reason } });
  },

  async setUserModuleAccess(
    id: string,
    moduleAccess: Record<string, string>,
  ): Promise<{ id: string; moduleAccess: Record<string, string> }> {
    return api(`/admin/users/${id}/module-access`, { method: 'POST', body: { moduleAccess } });
  },

  async roles(): Promise<RoleOption[]> {
    return api<RoleOption[]>('/admin/roles');
  },

  /** The permission matrix: modules, actions and every module:action pair. */
  async permissions(): Promise<PermissionMatrix> {
    return api<PermissionMatrix>('/admin/permissions');
  },

  async createRole(body: RoleBody): Promise<RoleOption> {
    return api<RoleOption>('/admin/roles', { method: 'POST', body });
  },

  async updateRole(id: string, body: RoleBody): Promise<RoleOption> {
    return api<RoleOption>(`/admin/roles/${id}`, { method: 'PATCH', body });
  },

  async deleteRole(id: string): Promise<{ id: string }> {
    return api<{ id: string }>(`/admin/roles/${id}`, { method: 'DELETE' });
  },

  async navEntries(): Promise<NavEntryView[]> {
    return api<NavEntryView[]>('/nav/admin');
  },

  async createNavEntry(body: NavEntryBody): Promise<NavEntryView> {
    return api<NavEntryView>('/nav/admin', { method: 'POST', body });
  },

  async updateNavEntry(id: string, body: NavEntryBody): Promise<NavEntryView> {
    return api<NavEntryView>(`/nav/admin/${id}`, { method: 'PATCH', body });
  },

  async deleteNavEntry(id: string): Promise<NavEntryView> {
    return api<NavEntryView>(`/nav/admin/${id}`, { method: 'DELETE' });
  },

  // --- audit log ---

  async auditLog(params: { entity?: string; action?: string; actorEmail?: string; from?: string; limit?: number; skip?: number }): Promise<AuditLogPage> {
    const qs = new URLSearchParams();
    if (params.entity) qs.set('entity', params.entity);
    if (params.action) qs.set('action', params.action);
    if (params.actorEmail) qs.set('actorEmail', params.actorEmail);
    if (params.from) qs.set('from', params.from);
    qs.set('limit', String(params.limit ?? 200));
    qs.set('skip', String(params.skip ?? 0));
    return api<AuditLogPage>(`/admin/audit-log?${qs.toString()}`);
  },

  async exportAuditLog(params: { entity?: string; action?: string; limit?: number; skip?: number }): Promise<AuditEntry[]> {
    const qs = new URLSearchParams();
    if (params.entity) qs.set('entity', params.entity);
    if (params.action) qs.set('action', params.action);
    qs.set('limit', String(params.limit ?? 5000));
    qs.set('skip', String(params.skip ?? 0));
    return api<AuditEntry[]>(`/admin/audit-log/export?${qs.toString()}`);
  },
};

/** A row in the user list. */
export interface UserOption {
  id: string;
  email: string;
  name: string;
  role: string;
  roleLabel?: string;
  projectScopeAll: boolean;
  projectIds: string[];
  clientIds: string[];
  isActive: boolean;
  lastLoginAt: string | null;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason: string;
  moduleAccess: Record<string, 'view' | 'add' | 'edit' | 'full'>;
  services: string[];
}

/** A user whose approval is pending or who was rejected. */
export interface PendingUser {
  id: string;
  name: string;
  email: string;
  roleName: string;
  createdAt: string;
  approvalStatus: 'pending' | 'rejected';
  rejectionReason: string;
}

/** A role as the admin UI needs it. */
export interface RoleOption {
  _id: string;
  name: string;
  label: string;
  description: string;
  permissions: string[];
  projectScopeAll: boolean;
  approvalLimit: number;
  isSystem: boolean;
}

/** Write payload for a role. */
export interface RoleBody {
  name?: string;
  label?: string;
  description?: string;
  permissions?: string[];
  projectScopeAll?: boolean;
  approvalLimit?: number;
}

/** The permission catalogue the backend enforces against. */
export interface PermissionMatrix {
  modules: string[];
  actions: string[];
  permissions: string[];
  moduleSuite?: Record<string, string>;
  moduleLabels?: Record<string, string>;
}

/** A sidebar entry as the admin editor sees it. */
export interface NavEntryView {
  id: string;
  suite: string;
  group: string;
  path: string;
  label: string;
  icon: string;
  description: string;
  requiredPermission: string;
  modules: string[];
  sortOrder: number;
  isActive: boolean;
}

export interface NavEntryBody {
  suite?: string;
  group?: string;
  path?: string;
  label?: string;
  icon?: string;
  description?: string;
  requiredPermission?: string;
  modules?: string[];
  sortOrder?: number;
  isActive?: boolean;
}

export interface AuditEntry {
  _id: string;
  actorId: string | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  entity: string;
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string;
  userAgent: string;
  createdAt: string;
}

export interface AuditLogPage {
  items: AuditEntry[];
  total: number;
  limit: number;
  skip: number;
}

/**
 * The record engine.
 *
 * `types` are the registers; `records` are the rows inside one. A screen never
 * names a Mongo collection — it names a type key, and the same five calls
 * serve every register in the app.
 */
export const records = {
  async types(suite?: string): Promise<RecordType[]> {
    return api<RecordType[]>(`/records/types${suite ? `?suite=${suite}` : ''}`);
  },

  async type(key: string): Promise<RecordType> {
    return api<RecordType>(`/records/types/${key}`);
  },

  async list(
    key: string,
    params: { search?: string; projectId?: string; limit?: number; skip?: number; sort?: string } = {},
  ): Promise<RecordListPage> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.projectId) qs.set('projectId', params.projectId);
    if (params.limit !== undefined) qs.set('limit', String(params.limit));
    if (params.skip !== undefined) qs.set('skip', String(params.skip));
    if (params.sort) qs.set('sort', params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return api<RecordListPage>(`/records/${key}${suffix}`);
  },

  async create(key: string, body: Record<string, unknown>): Promise<{ id: string; ref: string }> {
    return api(`/records/${key}`, { method: 'POST', body });
  },

  async update(
    key: string,
    id: string,
    body: Record<string, unknown>,
  ): Promise<{ id: string; ref: string }> {
    return api(`/records/${key}/${id}`, { method: 'PATCH', body });
  },

  async remove(key: string, id: string): Promise<{ id: string }> {
    return api(`/records/${key}/${id}`, { method: 'DELETE' });
  },

  /** Live status counts for one register — the raw material for dashboard tiles. */
  async statusCounts(key: string): Promise<Array<{ status: string; count: number }>> {
    return api(`/records/${key}/status-counts`);
  },

  /** The deals pipeline roll-up: funnel by stage, weighted value, win/loss. */
  async dealsPipeline(): Promise<DealPipeline> {
    return api<DealPipeline>('/records/deals-pipeline');
  },

  /** The composite dashboard read: every section derived from live registers. */
  async crmDashboard(): Promise<CrmDashboard> {
    return api<CrmDashboard>('/records/crm-dashboard');
  },

  /** Sum of one numeric field across a register's live rows. */
  async sum(key: string, field: string): Promise<number> {
    return api(`/records/${key}/sum/${field}`);
  },

  async vocabulary(): Promise<RecordTypeVocabulary> {
    return api<RecordTypeVocabulary>('/records/vocabulary');
  },

  async createType(body: Record<string, unknown>): Promise<{ id: string; key: string }> {
    return api('/records/types', { method: 'POST', body });
  },

  async updateType(id: string, body: Record<string, unknown>): Promise<{ id: string; key: string }> {
    return api(`/records/types/${id}`, { method: 'PATCH', body });
  },

  async removeType(id: string): Promise<{ id: string }> {
    return api(`/records/types/${id}`, { method: 'DELETE' });
  },
};

export const notificationBell = {
  async items(limit = 20): Promise<{ unreadCount: number; items: unknown[] }> {
    const qs = new URLSearchParams();
    qs.set('limit', String(limit));
    return api(`/notifications?${qs.toString()}`);
  },
};

/**
 * Social media webhook configs (admin only).
 */
export const webhook = {
  async list(): Promise<WebhookConfig[]> {
    return api<WebhookConfig[]>('/admin/webhooks');
  },

  async create(body: {
    name: string;
    platform: string;
    secret: string;
    defaultOwner?: string;
    defaultService?: string;
    fieldMap?: Record<string, string>;
  }): Promise<{ id: string }> {
    return api<{ id: string }>('/admin/webhooks', { method: 'POST', body });
  },

  async update(
    id: string,
    body: {
      name?: string;
      platform?: string;
      secret?: string;
      isActive?: boolean;
      defaultOwner?: string;
      defaultService?: string;
      fieldMap?: Record<string, string>;
    },
  ): Promise<{ id: string }> {
    return api<{ id: string }>(`/admin/webhooks/${id}`, { method: 'PATCH', body });
  },

  async remove(id: string): Promise<{ id: string }> {
    return api<{ id: string }>(`/admin/webhooks/${id}`, { method: 'DELETE' });
  },
};

/** One read of the composite dashboard. Every section is live-register data. */
export interface CrmDashboard {
  pipeline: DealPipeline;
  winRate: number;
  leads: {
    byStatus: Array<{ status: string; count: number }>;
    openValue: number;
    followUpsDue: number;
  };
  leadsBySource: Array<{ source: string; count: number }>;
  clients: {
    byStatus: Array<{ status: string; count: number }>;
    total: number;
  };
  tenders: {
    open: Array<{ ref: string; client: string; value: number; due: string; emd: number }>;
    openValue: number;
    emdOut: number;
  };
  quotations: {
    byResponse: Array<{ status: string; count: number }>;
    openValue: number;
  };
  contracts: {
    byStatus: Array<{ status: string; count: number }>;
    activeValue: number;
  };
  invoices: {
    byStatus: Array<{ status: string; count: number }>;
    openValue: number;
    overdue: Array<{ ref: string; client: string; amount: number; due: string; days: number }>;
    aging: { current: number; d30: number; d60: number; d90: number };
  };
  payments: {
    collected: number;
    unverified: number;
    byMethod: Array<{ method: string; amount: number }>;
    monthly: Array<{ label: string; amount: number }>;
  };
  campaigns: {
    rows: Array<{ name: string; channel: string; cost: number; closedValue: number; roi: number }>;
    totalCost: number;
    totalClosed: number;
  };
  dealsByService: Array<{ service: string; openValue: number; closedValue: number }>;
  dealsByOwner: Array<{ owner: string; openValue: number; closedValue: number }>;
  dealsByDivision: Array<{ division: string; count: number; value: number }>;
  calendar: {
    upcoming: Array<{ title: string; date: string; kind: string; owner: string }>;
  };
  notes: {
    openFollowUps: number;
    recent: Array<{ text: string; meta: string; followUp: boolean; author: string }>;
  };
  paymentMilestones: {
    byStatus: Array<{ status: string; count: number }>;
    totalDue: number;
    totalReceived: number;
    overdue: number;
  };
  documents: {
    byStatus: Array<{ status: string; count: number }>;
    pendingUpload: number;
    remindersSent: number;
  };
  targets: {
    totalTarget: number;
    totalAchieved: number;
    byHolder: Array<{ name: string; role: string; target: number; achieved: number; pct: number }>;
  };
  deletionRequests: {
    pending: number;
    approved: number;
    rejected: number;
  };
}

/** The deals pipeline roll-up, as the dashboard tile renders it. */
export interface DealPipeline {
  open: number;
  openValue: number;
  weightedValue: number;
  won: number;
  wonValue: number;
  lost: number;
  lostValue: number;
  stages: Array<{ stage: string; count: number; value: number; weighted: number }>;
}

// ---------------------------------------------------------------------------
// Head-office task register — shared live with the KEC ERP.
//
// The rows live in a shared database both apps point at
// (SHARED_MONGO_URI); the API calls below hit this app's own
// /api/admin/ho-tasks, which reads and writes that shared collection.
// Ownership is keyed by email: a task assigned in the ERP shows up here,
// and an update made here is picked up in the ERP.
// ---------------------------------------------------------------------------

export type HoTaskStatus = 'open' | 'in_progress' | 'blocked' | 'completed';
export type HoTaskCategory =
  | 'operations'
  | 'documentation'
  | 'reporting'
  | 'procurement'
  | 'site-work'
  | 'other';

export interface HoTaskUserOption {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface HoTaskAssigneeSummary {
  /** The assignee's email — the cross-app join key. */
  email: string;
  name: string;
  total: number;
  completed: number;
  pending: number;
  completionPct: number;
  avgProgress: number;
}
export interface HoTaskSummary {
  rows: HoTaskAssigneeSummary[];
  total: number;
  completed: number;
  pending: number;
  overallPct: number;
}
/** One roll-up row of the completion tracker — by department or by employee. */
export interface HoTaskTrackerRow {
  department: string;
  total: number;
  completed: number;
  pending: number;
  completionPct: number;
  avgProgress: number;
}
export interface HoTaskTrackerEmployee extends HoTaskTrackerRow {
  /** The employee's email — the cross-app join key. */
  email: string;
  name: string;
}
export interface HoTaskTracker {
  departments: HoTaskTrackerRow[];
  employees: HoTaskTrackerEmployee[];
  total: number;
  completed: number;
  pending: number;
  overallPct: number;
}
export interface HoTask {
  id: string;
  title: string;
  description: string;
  assignee: HoTaskUserOption;
  /** The assigner. `email` is the cross-app join key; `id` is the local
   *  user id of the app that last wrote the row. */
  assignedBy: { id: string; name: string; email: string };
  category: HoTaskCategory;
  department: string;
  project: { id: string; name: string } | null;
  linkedRef: string;
  progress: number;
  dueDate: string | null;
  priority: 'low' | 'medium' | 'high';
  status: HoTaskStatus;
  updateNote: string;
  updatedAtBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export const hoTasks = {
  async list(
    params: {
      status?: HoTaskStatus | '';
      category?: HoTaskCategory | '';
      projectId?: string;
      assigneeId?: string;
      search?: string;
      mine?: boolean;
    } = {},
  ): Promise<HoTask[]> {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.category) qs.set('category', params.category);
    if (params.projectId) qs.set('projectId', params.projectId);
    if (params.assigneeId) qs.set('assignee', params.assigneeId);
    if (params.search) qs.set('search', params.search);
    if (params.mine) qs.set('mine', '1');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return api<HoTask[]>(`/admin/ho-tasks${suffix}`);
  },

  async summary(): Promise<HoTaskSummary> {
    return api<HoTaskSummary>('/admin/ho-tasks/summary');
  },

  /** The completion tracker: roll-up by department and by employee. */
  async tracker(): Promise<HoTaskTracker> {
    return api<HoTaskTracker>('/admin/ho-tasks/tracker');
  },

  async users(): Promise<HoTaskUserOption[]> {
    return api<HoTaskUserOption[]>('/admin/ho-tasks/users');
  },

  async assign(body: {
    title: string;
    description: string;
    assigneeId: string;
    projectId?: string | null;
    linkedRef?: string;
    category?: HoTaskCategory;
    department?: string;
    dueDate?: string | null;
    priority?: 'low' | 'medium' | 'high';
  }): Promise<HoTask> {
    return api<HoTask>('/admin/ho-tasks', { method: 'POST', body });
  },

  async update(
    id: string,
    body: {
      status?: HoTaskStatus;
      updateNote?: string;
      progress?: number;
      assigneeId?: string;
      department?: string;
    },
  ): Promise<HoTask> {
    return api<HoTask>(`/admin/ho-tasks/${id}`, { method: 'PATCH', body });
  },
};
