import { useEffect, useRef, useState } from 'react'
import { Btn, useApp, useRows } from './core'

export const MAX_FILE_MB = 50

/** Attachments are real data: blob kept locally until the server confirms upload, then a row links it. */
export function Attachments({ ownerTable, ownerId }: { ownerTable: string; ownerId: string }) {
  const { t, store, toast } = useApp()
  const rows = useRows('attachments', r => r.owner_table === ownerTable && r.owner_id === ownerId, [ownerId])
  const input = useRef<HTMLInputElement>(null)
  const add = async (files: FileList | File[]) => {
    for (const f of Array.from(files)) {
      if (f.size > MAX_FILE_MB * 1024 * 1024) { toast(t('file_too_big', { mb: MAX_FILE_MB })); continue }
      const uid = store.backend.userId() || 'me'
      const path = `${uid}/${crypto.randomUUID()}-${f.name.replace(/[^\w.\-]+/g, '_')}`
      await store.saveFile(path, f)
      await store.save('attachments', { owner_table: ownerTable, owner_id: ownerId, storage_path: path, mime: f.type, size_bytes: f.size, name: f.name })
    }
  }
  return <div className="attachments">
    <div className="att-list">{rows.map(r => <AttView key={r.id} r={r} />)}</div>
    <div className="row wrap">
      <Btn kind="ghost" onClick={() => input.current?.click()}>📎 {t('attach')}</Btn>
      <VoiceRecorder onDone={b => add([new File([b], `voice-${Date.now()}.webm`, { type: b.type })])} />
      <input ref={input} type="file" multiple hidden accept="image/*,video/*,audio/*,application/pdf" onChange={e => e.target.files && add(e.target.files)} />
    </div>
    <p className="muted small">{t('storage_limits', { mb: MAX_FILE_MB })}</p>
  </div>
}

function AttView({ r }: { r: any }) {
  const { store, t } = useApp()
  const [url, setUrl] = useState<string | null>(null)
  const pending = store.isPending('attachments', r.id)
  useEffect(() => {
    let on = true
    ;(async () => {
      const local = await store.localBlob(r.storage_path)
      const blob = local || await store.backend.fetchFile(r.storage_path, r.mime)
      const u = blob ? URL.createObjectURL(blob) : null
      if (on) setUrl(u)
    })()
    return () => { on = false }
  }, [r.storage_path])
  const kind = (r.mime || '').split('/')[0]
  return <figure className="att">
    {!url ? <span>…</span> : kind === 'image' ? <img src={url} alt={r.name} loading="lazy" /> : kind === 'video' ? <video src={url} controls /> : kind === 'audio' ? <audio src={url} controls /> : <a href={url} target="_blank" rel="noreferrer">📄 {r.name}</a>}
    <figcaption>{pending ? '⏳ ' + t('uploading') : '✓'} <button className="link" onClick={() => store.remove('attachments', r.id)}>✕</button></figcaption>
  </figure>
}

export function VoiceRecorder({ onDone }: { onDone: (b: Blob) => void }) {
  const { t, toast } = useApp()
  const [rec, setRec] = useState<MediaRecorder | null>(null)
  const [sec, setSec] = useState(0)
  useEffect(() => { if (!rec) return; const i = setInterval(() => setSec(s => s + 1), 1000); return () => clearInterval(i) }, [rec])
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream); const chunks: Blob[] = []
      mr.ondataavailable = e => chunks.push(e.data)
      mr.onstop = () => { stream.getTracks().forEach(x => x.stop()); onDone(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })); setRec(null); setSec(0) }
      mr.start(); setRec(mr)
    } catch { toast(t('mic_denied')) }
  }
  return rec ? <Btn kind="danger" onClick={() => rec.stop()}>⏹ {sec}s</Btn> : <Btn kind="ghost" onClick={start}>🎙️ {t('record')}</Btn>
}
