'use client';

import { useCallback, useEffect, useState } from 'react';

import { webhook } from '@/lib/services';
import type { WebhookConfig } from '@/lib/types';
import { Button, PageHead, Panel } from '@/components/ui';

const PLATFORMS = [
  { value: 'facebook', label: 'Facebook Lead Ads' },
  { value: 'instagram', label: 'Instagram Lead Forms' },
  { value: 'linkedin', label: 'LinkedIn Lead Gen Forms' },
  { value: 'google_forms', label: 'Google Forms (via Zapier / Make)' },
  { value: 'other', label: 'Other' },
] as const;

const PLATFORM_LABELS: Record<string, string> = Object.fromEntries(
  PLATFORMS.map((p) => [p.value, p.label]),
);

const BLANK: WebhookConfig = {
  id: '',
  name: '',
  platform: 'facebook',
  secret: '',
  isActive: true,
  fieldMap: {},
  defaultOwner: '',
  defaultService: '',
  createdAt: '',
  updatedAt: '',
};

export default function SocialMediaWebhooksPage() {
  const [configs, setConfigs] = useState<WebhookConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<WebhookConfig | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await webhook.list();
      setConfigs(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load webhook configs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    if (!form) return;
    setSaving(true);
    try {
      const body = {
        name: form.name,
        platform: form.platform,
        secret: form.secret,
        defaultOwner: form.defaultOwner,
        defaultService: form.defaultService,
        fieldMap: form.fieldMap,
      };
      if (form.id) {
        await webhook.update(form.id, body);
      } else {
        await webhook.create(body);
      }
      setForm(null);
      void load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!confirm('Delete this webhook config? The endpoint will immediately stop accepting leads.')) return;
    await webhook.remove(id);
    void load();
  }

  return (
    <>
      <PageHead
        title="Social media webhooks"
        description="Map incoming lead forms from social platforms to the Leads register. Each config stores the shared secret used to verify inbound requests."
        actions={!form ? <Button onClick={() => setForm({ ...BLANK })}>+ New webhook</Button> : undefined}
      />

      {error
        ? (
            <Panel>
              <p style={{ color: 'var(--danger)' }}>{error}</p>
            </Panel>
          )
        : null}

      {form
        ? (
            <Panel title={form.id ? 'Edit webhook config' : 'New webhook config'}>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Name</label>
                  <input
                    className="w-full rounded border px-3 py-1.5 text-[13px]"
                    style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. KEC Facebook Page"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Platform</label>
                  <select
                    className="w-full rounded border px-3 py-1.5 text-[13px]"
                    style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}
                    value={form.platform}
                    onChange={(e) => setForm({ ...form, platform: e.target.value })}
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Shared secret</label>
                  <input
                    className="w-full rounded border px-3 py-1.5 text-[13px]"
                    style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}
                    value={form.secret}
                    onChange={(e) => setForm({ ...form, secret: e.target.value })}
                    placeholder="Any strong random string"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Default owner RM</label>
                  <input
                    className="w-full rounded border px-3 py-1.5 text-[13px]"
                    style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}
                    value={form.defaultOwner}
                    onChange={(e) => setForm({ ...form, defaultOwner: e.target.value })}
                    placeholder="RM user name"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Default service</label>
                  <input
                    className="w-full rounded border px-3 py-1.5 text-[13px]"
                    style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}
                    value={form.defaultService}
                    onChange={(e) => setForm({ ...form, defaultService: e.target.value })}
                    placeholder="e.g. Fire Protection"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
                  <Button onClick={() => setForm(null)}>Cancel</Button>
                </div>
              </div>
            </Panel>
          )
        : null}

      <Panel title="Webhook endpoints" sub={loading ? 'loading…' : `${configs.length} configs`} bodyless>
        {loading
          ? (
              <p className="p-4 text-[13px]" style={{ color: 'var(--muted)' }}>Loading…</p>
            )
          : configs.length === 0
            ? (
                <p className="p-4 text-[13px]" style={{ color: 'var(--muted)' }}>
                  No webhook configs yet. Add one to start receiving leads from social platforms.
                </p>
              )
            : (
                <table className="w-full text-[13px]">
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--line)' }}>
                      <th className="p-3 text-left font-medium" style={{ color: 'var(--muted)' }}>Name</th>
                      <th className="p-3 text-left font-medium" style={{ color: 'var(--muted)' }}>Platform</th>
                      <th className="p-3 text-left font-medium" style={{ color: 'var(--muted)' }}>Secret</th>
                      <th className="p-3 text-left font-medium" style={{ color: 'var(--muted)' }}>Active</th>
                      <th className="p-3 text-left font-medium" style={{ color: 'var(--muted)' }}>Endpoint URL</th>
                      <th className="p-3 text-right font-medium" style={{ color: 'var(--muted)' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {configs.map((c) => (
                      <tr key={c.id} style={{ borderBottom: '1px solid var(--line-2)' }}>
                        <td className="p-3">{c.name}</td>
                        <td className="p-3">{PLATFORM_LABELS[c.platform] ?? c.platform}</td>
                        <td className="p-3 font-mono text-[11.5px]" style={{ color: 'var(--muted)' }}>
                          {c.secret.slice(0, 8)}****
                        </td>
                        <td className="p-3">
                          {c.isActive
                            ? (
                                <span className="inline-block rounded-full px-2 py-0.5 text-[11px] font-medium"
                                  style={{ background: 'rgba(34,197,94,.12)', color: 'var(--ok)' }}>
                                  Active
                                </span>
                              )
                            : (
                                <span className="inline-block rounded-full px-2 py-0.5 text-[11px] font-medium"
                                  style={{ background: 'rgba(100,116,139,.12)', color: 'var(--muted)' }}>
                                  Inactive
                                </span>
                              )}
                        </td>
                        <td className="p-3 font-mono text-[11.5px]" style={{ color: 'var(--muted)' }}>
                          {window.location.origin}/api/webhook/leads/{c.platform}/{c.secret.slice(0, 8)}****
                        </td>
                        <td className="p-3 text-right">
                          <Button className="mr-1" onClick={() => setForm(c)}>Edit</Button>
                          <Button onClick={() => remove(c.id)}>Delete</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
      </Panel>
    </>
  );
}
