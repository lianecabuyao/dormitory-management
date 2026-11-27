import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { errorMessage } from '../hooks'
import { useToast } from '../toast'
import type { Payment } from '../types'

/**
 * "View receipt" for a payment's proof. Receipts are private, so the file is downloaded
 * with the sign-in token and shown from memory instead of being linked directly.
 */
export function ProofButton({ payment }: { payment: Payment }) {
  const notify = useToast()
  const [loading, setLoading] = useState(false)
  const [imageUrl, setImageUrl] = useState<string | null>(null)

  // Free the in-memory copy when the viewer closes.
  useEffect(() => {
    if (!imageUrl) return
    return () => URL.revokeObjectURL(imageUrl)
  }, [imageUrl])

  if (!payment.hasProof) return <span className="muted small">No receipt</span>

  const open = async () => {
    setLoading(true)
    try {
      const blob = await api.payments.proof(payment.id)
      const url = URL.createObjectURL(blob)
      if (blob.type === 'application/pdf') {
        window.open(url, '_blank', 'noopener')
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
      } else {
        setImageUrl(url)
      }
    } catch (e) {
      notify('error', errorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <button type="button" className="btn btn-small" disabled={loading} onClick={() => void open()}>
        {loading ? 'Opening…' : 'View receipt'}
      </button>
      {imageUrl && <ReceiptViewer url={imageUrl} payment={payment} onClose={() => setImageUrl(null)} />}
    </>
  )
}

function ReceiptViewer({ url, payment, onClose }: { url: string; payment: Payment; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="gallery" role="dialog" aria-modal="true" aria-label="Proof of payment" onClick={onClose}>
      <div className="gallery-inner" onClick={(e) => e.stopPropagation()}>
        <div className="gallery-head">
          <strong>Proof of payment</strong>
          <span className="muted small">
            {payment.paymentMethod}
            {payment.referenceNumber ? ` · Ref ${payment.referenceNumber}` : ''}
          </span>
          <button ref={closeRef} type="button" className="btn btn-small" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="gallery-stage">
          <img src={url} alt="Receipt attached by the tenant" />
        </div>
      </div>
    </div>
  )
}
