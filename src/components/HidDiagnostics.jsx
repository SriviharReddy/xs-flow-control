import React, { useEffect, useState } from 'react';
import { RefreshCw, Copy, Trash2, Activity, Check } from 'lucide-react';
import { hidService } from '../services/hidService';

const LEVEL_COLORS = {
  tx: '#38BDF8',
  rx: '#00E5A3',
  ack: '#A78BFA',
  warn: '#F59E0B',
  error: '#EF4444',
  info: '#A1A1AA',
};

const formatReports = (reports) => {
  if (!reports || reports.length === 0) return 'none';
  return reports
    .map((r) => (r.byteLength != null ? `#${r.reportId} (${r.byteLength}B)` : `#${r.reportId}`))
    .join(', ');
};

export default function HidDiagnostics() {
  const [diag, setDiag] = useState(() => hidService.getDiagnostics());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const refresh = () => setDiag(hidService.getDiagnostics());
    const unsubLogs = hidService.subscribeLogs(refresh);
    const unsubStatus = hidService.subscribe(refresh);
    refresh();
    return () => {
      unsubLogs();
      unsubStatus();
    };
  }, []);

  const handleCopy = async () => {
    const payload = JSON.stringify(hidService.getDiagnostics(), null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = payload;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const buttonStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid var(--border-color)',
    color: 'var(--text-secondary)',
    padding: '5px 10px',
    borderRadius: '7px',
    fontSize: '11.5px',
    fontWeight: 500,
    cursor: 'pointer',
  };

  const pillBase = {
    padding: '3px 9px',
    borderRadius: '999px',
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
    border: '1px solid var(--border-color)',
    fontSize: '11px',
    fontWeight: 500,
    color: 'var(--text-secondary)',
  };

  return (
    <div className="double-bezel" style={{ marginTop: '4px' }}>
      <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Activity size={14} color="var(--accent-teal)" />
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                HID / BLE Diagnostics
              </h3>
            </div>
            <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
              Inspect detected 0x04F3 collections, report lengths, and live TX/RX/ACK packets.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <button style={buttonStyle} onClick={() => hidService.connectDevice().then(() => setDiag(hidService.getDiagnostics()))}>
              <RefreshCw size={12} /> Rescan
            </button>
            <button style={buttonStyle} onClick={() => hidService.pollStatusReport().then(() => setDiag(hidService.getDiagnostics()))}>
              Poll #5
            </button>
            <button style={buttonStyle} onClick={handleCopy}>
              {copied ? <Check size={12} color="var(--accent-teal)" /> : <Copy size={12} />}
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
            <button style={buttonStyle} onClick={() => hidService.clearDiagnostics()}>
              <Trash2 size={12} /> Clear
            </button>
          </div>
        </div>

        {/* Summary Pills */}
        <div className="tabular-nums" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <span style={{ ...pillBase, color: diag.connected ? 'var(--accent-teal)' : '#F87171', borderColor: diag.connected ? 'var(--border-accent)' : 'var(--status-error-border)' }}>
            Mode: {diag.mode}
          </span>
          <span style={pillBase}>
            Topology: {diag.splitCollections ? 'Split BLE' : diag.connected ? 'Combined' : 'None'}
          </span>
          <span style={{ ...pillBase, color: diag.writable ? 'var(--text-primary)' : '#FBBF24' }}>
            Write: {diag.writable ? 'Enabled (#6)' : 'Unavailable'}
          </span>
          <span style={pillBase}>
            Collections: {diag.allVendorDevices.length}
          </span>
          <span style={pillBase}>
            Events: {diag.logs.length}
          </span>
        </div>

        {/* Active Handles */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', fontSize: '11.5px' }}>
          {[
            { label: 'Feature Handle (#5 / #6)', dev: diag.featureDevice },
            { label: 'Input Handle (#4)', dev: diag.inputDevice },
          ].map(({ label, dev }) => (
            <div
              key={label}
              style={{
                padding: '10px 12px',
                borderRadius: '9px',
                backgroundColor: 'rgba(0, 0, 0, 0.24)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontWeight: 600, fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                {label}
              </div>
              {dev ? (
                <div style={{ color: 'var(--text-primary)', lineHeight: 1.5, fontFamily: 'var(--font-mono)', fontSize: '10.5px' }}>
                  <div>{dev.productName} ({dev.productId}) · {dev.opened ? 'open' : 'closed'}</div>
                  {dev.collections.map((c, idx) => (
                    <div key={idx} style={{ color: 'var(--text-muted)' }}>
                      up:{c.usagePage} u:{c.usage} | in:[{formatReports(c.inputReports)}] feat:[{formatReports(c.featureReports)}]
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Not attached</div>
              )}
            </div>
          ))}
        </div>

        {/* Event Log */}
        <div
          style={{
            maxHeight: '210px',
            overflowY: 'auto',
            borderRadius: '9px',
            backgroundColor: 'rgba(0, 0, 0, 0.35)',
            border: '1px solid var(--border-subtle)',
            padding: '9px 12px',
            fontFamily: 'var(--font-mono)',
            fontSize: '10.5px',
            lineHeight: 1.55,
          }}
        >
          {diag.logs.length === 0 ? (
            <div style={{ color: 'var(--text-muted)' }}>No HID events recorded yet.</div>
          ) : (
            diag.logs.slice().reverse().map((entry) => (
              <div key={entry.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', padding: '2.5px 0' }}>
                <span style={{ color: 'var(--text-muted)' }}>{entry.ts.slice(11, 23)}</span>{' '}
                <span style={{ color: LEVEL_COLORS[entry.level] || '#A1A1AA', fontWeight: 600, textTransform: 'uppercase' }}>
                  [{entry.level}]
                </span>{' '}
                <span style={{ color: 'var(--text-primary)' }}>{entry.message}</span>
                {entry.meta && (
                  <div style={{ color: 'var(--text-muted)', wordBreak: 'break-all', paddingLeft: '14px' }}>
                    {entry.meta}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
