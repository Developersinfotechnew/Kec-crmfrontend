'use client';

import { useEffect, useState } from 'react';

import { records, type CrmDashboard } from '@/lib/services';
import { useSession } from '@/app/session';
import {
  Chip,
  DataTable,
  DonutChart,
  Feed,
  HBarChart,
  KpiGrid,
  LineChart,
  Notice,
  PageHead,
  Panel,
  StackedBar,
} from '@/components/ui';

/**
 * CRM Dashboard.
 *
 * One live read (`/records/crm-dashboard`) feeds every section: the pipeline
 * funnel, win/loss, tenders due, invoice and payment aging, team view and the
 * activity feed. No static demo data — a blank register renders an empty
 * state, never a fake number.
 */

export default function CrmDashboard() {
  const { user } = useSession();
  const [data, setData] = useState<CrmDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canCrm = user?.permissions.includes('crm:view');

  useEffect(() => {
    if (!canCrm) return;
    let cancelled = false;
    records
      .crmDashboard()
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the dashboard');
      });
    return () => {
      cancelled = true;
    };
  }, [canCrm]);

  if (!canCrm) {
    return <Notice>You do not have access to the CRM dashboard.</Notice>;
  }

  if (error) {
    return <Notice>{error}</Notice>;
  }

  const d = data;

  return (
    <>
      <PageHead
        title="CRM Dashboard"
        description="The whole pipeline at a glance, read live from every register."
        actions={
          <button
            type="button"
            onClick={() => records.crmDashboard().then(setData).catch(() => {})}
            className="rounded-md px-3 py-[7px] text-[12px] font-medium"
            style={{ border: '1px solid var(--line)', background: 'var(--panel)', color: 'var(--text)' }}
          >
            Refresh
          </button>
        }
      />

      {d === null ? (
        <Panel title="Loading">
          <p className="m-0 text-[13px]" style={{ color: 'var(--muted)' }}>
            Reading the registers…
          </p>
        </Panel>
      ) : (
        <>
          {/* ---- top-line KPIs ---- */}
          <KpiGrid
            items={[
              {
                label: 'Open pipeline',
                value: `₹${d.pipeline.openValue.toLocaleString('en-IN')}L`,
                note: `${d.pipeline.open} open deals`,
                tone: 'good',
              },
              {
                label: 'Weighted pipeline',
                value: `₹${Math.round(d.pipeline.weightedValue).toLocaleString('en-IN')}L`,
                note: 'value × probability, open stages',
              },
              {
                label: 'Win rate',
                value: `${d.winRate}%`,
                note: `${d.pipeline.won} won · ${d.pipeline.lost} lost`,
                tone: d.pipeline.lost > 0 ? undefined : 'good',
              },
              {
                label: 'Invoices open',
                value: `₹${d.invoices.openValue.toLocaleString('en-IN')}L`,
                note: `${d.invoices.overdue.length} overdue`,
                tone: d.invoices.overdue.length > 0 ? 'bad' : 'good',
              },
              {
                label: 'Collected',
                value: `₹${d.payments.collected.toLocaleString('en-IN')}L`,
                note: `${d.payments.collected}L total`,
                tone: 'good',
              },
              {
                label: 'Campaign ROI',
                value: d.campaigns.totalCost > 0 ? `${(d.campaigns.totalClosed / d.campaigns.totalCost).toFixed(1)}×` : '—',
                note: `₹${d.campaigns.totalClosed}L closed on ₹${d.campaigns.totalCost}L spent`,
              },
              {
                label: 'Open tenders',
                value: String(d.tenders.open.length),
                note: `₹${d.tenders.openValue}L value · ₹${d.tenders.emdOut}L EMD out`,
              },
              {
                label: 'Follow-ups due',
                value: String(d.leads.followUpsDue + d.notes.openFollowUps),
                note: 'leads + open notes',
                tone: d.leads.followUpsDue + d.notes.openFollowUps > 0 ? 'warn' : 'good',
              },
              {
                label: 'Payment milestones',
                value: String(d.paymentMilestones.byStatus.length),
                note: `₹${d.paymentMilestones.totalReceived}L received of ₹${d.paymentMilestones.totalDue}L`,
                tone: d.paymentMilestones.overdue > 0 ? 'bad' : 'good',
              },
              {
                label: 'Pending docs',
                value: String(d.documents.pendingUpload),
                note: `${d.documents.remindersSent} reminders sent`,
                tone: d.documents.pendingUpload > 0 ? 'warn' : 'good',
              },
              {
                label: 'Deletion requests',
                value: String(d.deletionRequests.pending),
                note: 'awaiting approval',
                tone: d.deletionRequests.pending > 0 ? 'warn' : 'good',
              },
              {
                label: 'Target achieved',
                value: `₹${d.targets.totalAchieved.toLocaleString('en-IN')}L`,
                note: `of ₹${d.targets.totalTarget.toLocaleString('en-IN')}L target`,
              },
            ]}
          />

          {/* ---- row: leads by source + deals by division ---- */}
          <div className="mt-0 grid gap-[18px] grid-cols-1 lg:grid-cols-2">
            <Panel title="Leads by source" sub="incoming lead distribution" bodyless>
              <div className="p-4">
                {d.leadsBySource.length > 0 ? (
                  <HBarChart
                    items={d.leadsBySource.map((s) => ({
                      label: s.source,
                      value: s.count,
                    }))}
                    unit=" leads"
                  />
                ) : (
                  <EmptyRow text="No leads yet." />
                )}
              </div>
            </Panel>

            <Panel title="Deals by division" sub="KEC Projects vs KEC Business" bodyless>
              <div className="p-4">
                {d.dealsByDivision.length > 0 ? (
                  <StackedBar
                    unit="L"
                    rows={d.dealsByDivision.map((d) => ({
                      label: d.division,
                      segments: [
                        { value: d.value, color: 'var(--accent)', label: 'Value' },
                      ],
                    }))}
                  />
                ) : (
                  <EmptyRow text="No deals yet." />
                )}
              </div>
            </Panel>
          </div>

          {/* ---- row: payment milestones + documents + targets ---- */}
          <div className="mt-0 grid gap-[18px] grid-cols-1 lg:grid-cols-3">
            <Panel title="Payment milestones" sub={`₹${d.paymentMilestones.totalReceived}L received`} bodyless>
              <div className="p-4">
                {d.paymentMilestones.byStatus.length > 0 ? (
                  <HBarChart
                    items={d.paymentMilestones.byStatus.map((s) => ({
                      label: s.status,
                      value: s.count,
                      tone: s.status === 'Received' ? 'ok' : s.status === 'Overdue' ? 'bad' : undefined,
                    }))}
                    unit=" milestones"
                  />
                ) : (
                  <EmptyRow text="No payment milestones yet." />
                )}
              </div>
            </Panel>

            <Panel title="Project documents" sub={`${d.documents.pendingUpload} pending upload`}>
              {d.documents.byStatus.length > 0 ? (
                <div className="p-4">
                  <HBarChart
                    items={d.documents.byStatus.map((s) => ({
                      label: s.status,
                      value: s.count,
                      tone: s.status === 'Uploaded' ? 'ok' : s.status === 'Pending' ? 'warn' : undefined,
                    }))}
                    unit=" docs"
                  />
                </div>
              ) : (
                <EmptyRow text="No documents yet." />
              )}
            </Panel>

            <Panel title="Sales targets" sub={`₹${d.targets.totalAchieved}L of ₹${d.targets.totalTarget}L`} bodyless>
              <div className="p-4">
                {d.targets.byHolder.length > 0 ? (
                  <div className="grid gap-2">
                    {d.targets.byHolder.slice(0, 6).map((t) => (
                      <div key={t.name} className="flex items-center justify-between text-[12.5px]">
                        <span className="truncate" style={{ color: 'var(--ink)', maxWidth: '40%' }}>
                          {t.name}
                        </span>
                        <span className="num flex-none" style={{ color: 'var(--muted)' }}>
                          {t.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyRow text="No targets set yet." />
                )}
              </div>
            </Panel>
          </div>

          {/* ---- row: team + upcoming + activity ---- */}
          <div className="mt-5 grid gap-[18px] grid-cols-1 lg:grid-cols-2">
            <Panel title="Pipeline by stage" sub="deals · live" bodyless>
              <div className="p-4">
                {d.pipeline.stages.length > 0 ? (
                  <HBarChart
                    items={d.pipeline.stages.map((s) => ({
                      label: s.stage,
                      value: s.count,
                      tone: s.stage === 'Won' ? 'ok' : s.stage === 'Lost' ? 'bad' : undefined,
                    }))}
                    unit=" deals"
                  />
                ) : (
                  <EmptyRow text="No deals yet — add a deal and the funnel fills in." />
                )}
              </div>
            </Panel>

            <Panel title="Deals by service line" sub="open vs closed value, ₹L" bodyless>
              <div className="p-4">
                {d.dealsByService.length > 0 ? (
                  <StackedBar
                    unit="L"
                    rows={d.dealsByService.map((s) => ({
                      label: s.service,
                      segments: [
                        { value: s.openValue, color: 'var(--accent)', label: 'Open' },
                        { value: s.closedValue, color: 'var(--ok)', label: 'Won' },
                      ],
                    }))}
                  />
                ) : (
                  <EmptyRow text="No deals yet." />
                )}
              </div>
            </Panel>
          </div>

          {/* ---- row: win/loss donut + leads donut + leads open value ---- */}
          <div className="mt-0 grid gap-[18px] grid-cols-1 lg:grid-cols-3">
            <Panel title="Win / loss" sub="closed deals">
              <DonutChart
                segments={[
                  { value: d.pipeline.won, color: 'var(--ok)', label: `Won · ₹${d.pipeline.wonValue}L` },
                  { value: d.pipeline.lost, color: 'var(--danger)', label: `Lost · ₹${d.pipeline.lostValue}L` },
                ]}
                centreLabel={`${d.winRate}%`}
                centreSub="win rate"
                fillCentre
              />
            </Panel>

            <Panel title="Leads by status">
              <DonutChart
                segments={d.leads.byStatus.map((s) => ({
                  value: s.count,
                  color: leadColor(s.status),
                  label: s.status,
                }))}
                centreLabel={String(d.leads.openValue)}
                centreSub="open value ₹L"
                fillCentre
              />
            </Panel>

            <Panel title="Clients" sub={String(d.clients.total)}>
              <DonutChart
                segments={d.clients.byStatus.map((s) => ({
                  value: s.count,
                  color: clientColor(s.status),
                  label: s.status,
                }))}
                centreLabel={String(d.clients.total)}
                centreSub="companies"
              />
            </Panel>
          </div>

          {/* ---- row: tenders + quotations ---- */}
          <div className="mt-0 grid gap-[18px] grid-cols-1 lg:grid-cols-2">
            <Panel title="Open tenders by due date" sub={`₹${d.tenders.openValue}L value · ₹${d.tenders.emdOut}L EMD out`} bodyless>
              {d.tenders.open.length > 0 ? (
                <DataTable
                  columns={[
                    { key: 'ref', label: 'Ref no.' },
                    { key: 'client', label: 'Client' },
                    { key: 'value', label: 'Value (₹L)', align: 'right' },
                    { key: 'emd', label: 'EMD (₹L)', align: 'right' },
                    { key: 'due', label: 'Due' },
                  ]}
                  rows={d.tenders.open.map((t) => [
                    t.ref,
                    t.client,
                    t.value.toLocaleString('en-IN'),
                    t.emd.toLocaleString('en-IN'),
                    <Chip key="due" tone={daysUntil(t.due) <= 7 ? 'bad' : daysUntil(t.due) <= 21 ? 'warn' : 'ok'}>
                      {t.due}
                    </Chip>,
                  ])}
                />
              ) : (
                <EmptyRow text="No open tenders — new bids appear here when a tender row is added." />
              )}
            </Panel>

            <Panel title="Quotations by client response" sub={`₹${d.quotations.openValue}L under review`}>
              {d.quotations.byResponse.length > 0 ? (
                <HBarChart
                  items={d.quotations.byResponse.map((s) => ({
                    label: s.status,
                    value: s.count,
                    tone: s.status === 'Accepted' ? 'ok' : s.status === 'Rejected' ? 'bad' : undefined,
                  }))}
                  unit=" quotes"
                />
              ) : (
                <EmptyRow text="No quotations yet." />
              )}
            </Panel>
          </div>

          {/* ---- row: invoice aging + payments monthly + collection methods ---- */}
          <div className="mt-0 grid gap-[18px] grid-cols-1 lg:grid-cols-3">
            <Panel title="Invoice aging" sub={`₹${d.invoices.openValue}L open`} bodyless>
              <div className="p-4">
                <HBarChart
                  items={[
                    { label: 'Current (not yet due)', value: d.invoices.aging.current, tone: 'info' },
                    { label: '1–30 days', value: d.invoices.aging.d30, tone: 'warn' },
                    { label: '31–60 days', value: d.invoices.aging.d60, tone: 'warn' },
                    { label: '60+ days', value: d.invoices.aging.d90, tone: 'bad' },
                  ]}
                  unit="L"
                />
                {d.invoices.overdue.length > 0 ? (
                  <div className="mt-3 grid gap-1.5">
                    <div className="text-[11.5px] font-semibold" style={{ color: 'var(--muted)' }}>
                      Oldest overdue invoices
                    </div>
                    {d.invoices.overdue.map((o) => (
                      <div
                        key={o.ref}
                        className="flex items-center justify-between rounded px-2.5 py-1.5 text-[12.5px]"
                        style={{ background: 'var(--panel-2)', border: '1px solid var(--line-2)' }}
                      >
                        <span style={{ color: 'var(--ink)' }}>
                          {o.ref} · {o.client}
                        </span>
                        <span className="num" style={{ color: 'var(--danger)' }}>
                          ₹{o.amount}L · {o.days}d
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </Panel>

            <Panel title="Collections, last 6 months" sub={`₹${d.payments.collected}L total`}>
              <LineChart
                points={d.payments.monthly.map((m, i) => ({ x: i, y: m.amount, label: m.label }))}
                unit="₹L"
                color="var(--ok)"
                height={150}
              />
              {d.payments.unverified > 0 ? (
                <p className="m-0 mt-2 text-[12px]" style={{ color: 'var(--warn)' }}>
                  ₹{d.payments.unverified}L collected but not yet verified.
                </p>
              ) : null}
            </Panel>

            <Panel title="Collection by method" sub={`₹${d.payments.unverified}L unverified`}>
              <HBarChart
                items={d.payments.byMethod.map((m) => ({
                  label: m.method,
                  value: m.amount,
                }))}
                unit="L"
                color="var(--ok)"
              />
            </Panel>
          </div>

          {/* ---- row: campaigns + contracts ---- */}
          <div className="mt-0 grid gap-[18px] grid-cols-1 lg:grid-cols-2">
            <Panel title="Campaigns" sub="ROI = closed value ÷ cost" bodyless>
              {d.campaigns.rows.length > 0 ? (
                <DataTable
                  columns={[
                    { key: 'name', label: 'Campaign' },
                    { key: 'channel', label: 'Channel' },
                    { key: 'cost', label: 'Cost (₹L)', align: 'right' },
                    { key: 'closedValue', label: 'Closed (₹L)', align: 'right' },
                    { key: 'roi', label: 'ROI', align: 'right' },
                  ]}
                  rows={d.campaigns.rows.map((c) => [
                    c.name,
                    c.channel,
                    c.cost.toLocaleString('en-IN'),
                    c.closedValue.toLocaleString('en-IN'),
                    <Chip key="roi" tone={c.roi >= 3 ? 'ok' : c.roi >= 1 ? 'warn' : 'bad'}>
                      {c.roi}×
                    </Chip>,
                  ])}
                />
              ) : (
                <EmptyRow text="No campaigns yet." />
              )}
            </Panel>

            <Panel title="Contracts" sub={`₹${d.contracts.activeValue}L active`} bodyless>
              {d.contracts.byStatus.length > 0 ? (
                <div className="p-4">
                  <HBarChart
                    items={d.contracts.byStatus.map((s) => ({
                      label: s.status,
                      value: s.count,
                      tone: s.status === 'In execution' ? 'ok' : s.status === 'Disputed' ? 'bad' : undefined,
                    }))}
                    unit=" contracts"
                  />
                </div>
              ) : (
                <EmptyRow text="No contracts yet." />
              )}
            </Panel>
          </div>

          {/* ---- row: team + upcoming + activity ---- */}
          <div className="mt-0 grid gap-[18px] grid-cols-1 lg:grid-cols-3">
            <Panel title="Team view" sub="open vs closed value by owner, ₹L">
              {d.dealsByOwner.length > 0 ? (
                <div className="p-4">
                  <StackedBar
                    unit="L"
                    rows={d.dealsByOwner.map((o) => ({
                      label: o.owner,
                      segments: [
                        { value: o.openValue, color: 'var(--accent)', label: 'Open' },
                        { value: o.closedValue, color: 'var(--ok)', label: 'Won' },
                      ],
                    }))}
                  />
                </div>
              ) : (
                <EmptyRow text="Team KPIs light up once deals carry an owner." />
              )}
            </Panel>

            <Panel title="Upcoming calendar" sub="scheduled events">
              <div className="grid gap-1.5 p-4">
                {d.calendar.upcoming.length > 0 ? (
                  d.calendar.upcoming.map((e) => (
                    <div key={e.title} className="flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="truncate" style={{ color: 'var(--ink)' }}>
                        {e.title}
                      </span>
                      <span className="num flex-none" style={{ color: 'var(--muted)' }}>
                        {e.date} · {e.owner}
                      </span>
                    </div>
                  ))
                ) : (
                  <EmptyRow text="Nothing scheduled." />
                )}
              </div>
            </Panel>

            <Panel title="Recent notes" sub={`${d.notes.openFollowUps} follow-ups open`} bodyless>
              <Feed
                items={
                  d.notes.recent.length > 0
                    ? d.notes.recent.map((n) => ({
                        text: n.text,
                        meta: `${n.meta}${n.followUp ? ' · follow-up' : ''}${n.author ? ` · ${n.author}` : ''}`,
                        tone: n.followUp ? 'warn' : undefined,
                      }))
                    : [{ text: 'No notes yet.' }]
                }
              />
            </Panel>
          </div>

          {/* ---- invoice status detail ---- */}
          <Panel title="Invoices by status" sub={`₹${d.invoices.openValue}L open`} bodyless>
            <div className="p-4">
              {d.invoices.byStatus.length > 0 ? (
                <HBarChart
                  items={d.invoices.byStatus.map((s) => ({
                    label: s.status,
                    value: s.count,
                    tone: s.status === 'Paid' ? 'ok' : s.status === 'Overdue' ? 'bad' : undefined,
                  }))}
                  unit=" invoices"
                />
              ) : (
                <EmptyRow text="No invoices yet." />
              )}
            </div>
          </Panel>
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function EmptyRow({ text }: { text: string }) {
  return (
    <div className="px-4 py-8 text-center text-[13px]" style={{ color: 'var(--muted)' }}>
      {text}
    </div>
  );
}

function leadColor(status: string): string {
  switch (status) {
    case 'New Lead':
      return 'var(--blue)';
    case 'Contacted':
      return 'var(--accent)';
    case 'Follow-Up Scheduled':
      return 'var(--amber)';
    case 'Online Meeting Conducted':
      return 'var(--amber)';
    case 'Site / Plant Visit Scheduled':
      return 'var(--amber)';
    case 'Proposal Submitted':
      return 'var(--amber)';
    case 'Negotiation Stage':
      return 'var(--warn)';
    case 'Converted to Deal':
      return 'var(--ok)';
    case 'Lead Lost':
      return 'var(--danger)';
    default:
      return 'var(--muted)';
  }
}

function clientColor(status: string): string {
  switch (status) {
    case 'Client':
      return 'var(--ok)';
    case 'Prospect':
      return 'var(--blue)';
    case 'Inactive':
      return 'var(--faint)';
    default:
      return 'var(--muted)';
  }
}

function daysUntil(dateStr: string): number {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 999;
  return Math.floor((d.getTime() - Date.now()) / 86_400_000);
}

