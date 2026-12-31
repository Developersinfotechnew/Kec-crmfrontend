import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';

import { env } from '../config/env.js';
import { connectMongo, disconnectMongo } from '../core/db/index.js';
import { logger } from '../core/logger/index.js';
import { Client, NavEntry, RefreshToken, Role, User } from '../modules/admin/index.js';
import { NAV_SEED } from '../modules/admin/nav.seed.js';
import { ROLES } from '../modules/admin/role.seed.js';
import { RecordType } from '../modules/records/record-type.model.js';
import { Counter, DataRecord } from '../modules/records/record.model.js';
import { RECORD_TYPE_SEED } from '../modules/records/record.seed.js';

/**
 * Seeds the identity core: roles, one demo client, nav entries and record
 * types, plus demo users when SEED_DEMO_USERS=1.
 *
 * Idempotent by design. Running it twice must not create duplicates or reset
 * a password the operator has since changed. Pass `--reset` to force a full
 * rebuild of the seeded collections.
 */

const DEMO_PASSWORD = 'Passw0rd!';

const rolesByName = new Map<string, string>();

async function seedRoles(): Promise<void> {
  for (const seed of ROLES) {
    const role = await Role.findOneAndUpdate(
      { name: seed.name },
      {
        $set: {
          label: seed.label,
          description: seed.description,
          permissions: seed.permissions,
          projectScopeAll: seed.projectScopeAll,
          approvalLimit: seed.approvalLimit,
          isSystem: true,
        },
        $setOnInsert: { name: seed.name },
      },
      { upsert: true, new: true },
    ).exec();
    rolesByName.set(seed.name, String(role._id));
  }
  logger.info({ count: ROLES.length }, 'roles seeded');
}

async function seedNav(): Promise<void> {
  for (const entry of NAV_SEED) {
    await NavEntry.findOneAndUpdate(
      { path: entry.path },
      { $set: { ...entry, isActive: true } },
      { upsert: true, new: true },
    ).exec();
  }
  logger.info({ count: NAV_SEED.length }, 'nav entries seeded');
}

async function seedRecordTypes(): Promise<void> {
  for (const seed of RECORD_TYPE_SEED) {
    await RecordType.findOneAndUpdate(
      { key: seed.key },
      {
        $set: {
          label: seed.label,
          description: seed.description,
          permissionModule: seed.permissionModule,
          suite: seed.suite,
          icon: seed.icon,
          refPrefix: seed.refPrefix,
          titleField: seed.titleField,
          fields: seed.fields,
          isSystem: true,
          isActive: true,
          deletedAt: null,
        },
        $setOnInsert: { key: seed.key },
      },
      { upsert: true, new: true },
    ).exec();
  }
  logger.info({ count: RECORD_TYPE_SEED.length }, 'record types seeded');
}

async function seedClient(): Promise<void> {
  const role = rolesByName.get('superadmin');
  if (!role) return;

  const existing = await Client.findOne({ code: 'KEC' }).exec();
  if (existing) return;

  await Client.create({
    code: 'KEC',
    name: 'KEC Agritech Pvt. Ltd.',
    plant: 'Corporate',
    services: ['shared'],
    contacts: [],
    contactName: 'Admin',
    contactEmail: 'admin@kec.local',
    contactPhone: '',
    externalRef: '',
    isActive: true,
  });
  logger.info({ code: 'KEC' }, 'client seeded');
}

/**
 * Identity parity with KEC-ERP. The same users, roles and demo credentials live
 * in both apps so an operator can use one brain for both.
 *
 * - `role` is a key into role.seed.ts; the role now includes the ERP-parity set.
 * - Each user is seeded under BOTH `@kec.local` (the CRM convention, kept) and
 *   `@kec.in` (the ERP convention) so either login works. All share DEMO_PASSWORD.
 * - `phone` mirrors the ERP dual-channel reset number for the same person.
 * - `sales` is CRM-only (the sales pipeline head); it is not in the ERP set but
 *   is kept because it is a documented CRM login.
 *
 * Idempotent: existing emails are skipped so a re-run never resets a password
 * the operator has since changed.
 */
interface UserSeed {
  slug: string;
  name: string;
  role: string;
  /** Phone the OTP is also delivered to (dual-channel reset). */
  phone: string;
}

const USERS: UserSeed[] = [
  { slug: 'admin', name: 'KEC Administrator', role: 'superadmin', phone: '+919876500001' },
  { slug: 'ceo', name: 'KEC Chief Executive', role: 'ceo', phone: '+919876500002' },
  { slug: 'director', name: 'PMC Project Director', role: 'pmcdirector', phone: '+919876500003' },
  { slug: 'pm', name: 'Rakesh Verma', role: 'projectmanager', phone: '+919876500004' },
  { slug: 'site', name: 'Imran Qureshi', role: 'siteengineer', phone: '+919876500005' },
  { slug: 'procurement', name: 'Neha Sharma', role: 'procurement', phone: '+919876500006' },
  { slug: 'stores', name: 'Devendra Yadav', role: 'storekeeper', phone: '+919876500007' },
  { slug: 'finance', name: 'Priya Menon', role: 'commercialfinance', phone: '+919876500008' },
  { slug: 'compliance', name: 'Anand Pillai', role: 'compliance', phone: '+919876500009' },
  { slug: 'hr', name: 'Kavita Deshmukh', role: 'hr', phone: '+919876500010' },
  { slug: 'backoffice', name: 'Sunita Rao', role: 'backoffice', phone: '+919876500011' },
  { slug: 'developer', name: 'Developers Infotech', role: 'developer', phone: '+919876500012' },
  { slug: 'sales', name: 'Sales Head', role: 'saleshead', phone: '+919876500013' },
];

const USER_DOMAINS = ['kec.local', 'kec.in'] as const;

async function seedUsers(): Promise<void> {
  if (!env.seedDemoUsers) {
    logger.info('demo users skipped (SEED_DEMO_USERS not set)');
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, env.bcryptRounds);
  let seeded = 0;

  for (const seed of USERS) {
    const roleId = rolesByName.get(seed.role);
    if (!roleId) {
      throw new Error(`Role not found for seed user ${seed.slug}: ${seed.role}`);
    }
    const role = await Role.findById(roleId).exec();
    if (!role) {
      throw new Error(`Role document missing: ${seed.role}`);
    }

    for (const domain of USER_DOMAINS) {
      const email = `${seed.slug}@${domain}`;
      const exists = await User.findOne({ email }).exec();
      if (exists) continue;

      await User.create({
        email,
        name: seed.name,
        roleId,
        roleName: seed.role,
        // Denormalised at seed; login and the boot resync keep them current.
        permissions: role.permissions,
        projectScopeAll: role.projectScopeAll,
        projectIds: [] as Types.ObjectId[],
        clientIds: [] as Types.ObjectId[],
        phone: seed.phone,
        isActive: true,
        // Seeded users are pre-approved. The approval gate protects users
        // created through the admin UI, not the bootstrap seed itself.
        approvalStatus: 'approved' as const,
        approvalBy: null,
        approvalAt: new Date(),
        rejectionReason: '',
        moduleAccess: {},
        services: [],
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: null,
        deletedAt: null,
        passwordHash,
      });
      seeded += 1;
    }
  }
  logger.info({ seeded }, 'demo users seeded');
}

export async function runSeed(): Promise<void> {
  await connectMongo();
  await seedRoles();
  await seedNav();
  await seedRecordTypes();
  await seedClient();
  await seedUsers();
  logger.info('seed complete');
  await disconnectMongo();
}

if (process.argv[1] && process.argv[1].includes('seed.ts')) {
  runSeed()
    .catch((err: unknown) => {
      logger.fatal({ err }, 'seed failed');
      process.exit(1);
    });
}
