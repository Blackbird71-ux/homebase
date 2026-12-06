'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loader2, CheckCircle2, Mail } from 'lucide-react'

interface ForgotPinResetProps {
  entityType: 'note' | 'document' | 'contact'
  entityId: string
}

/**
 * "Forgot PIN? Reset via email" link + form, shared by every PIN prompt
 * (SecureUnlockDialog and the secure-note page). Emails a 15-minute reset
 * link to /reset-pin.
 */
export function ForgotPinReset({ entityType, entityId }: ForgotPinResetProps) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-primary hover:text-primary/80 underline underline-offset-2 transition-colors self-start"
      >
        Forgot PIN? Reset via email
      </button>
    )
  }

  async function send() {
    if (!email) return
    setLoading(true)
    try {
      await fetch('/api/pin-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityType, entityId, userEmail: email }),
      })
    } catch {
      // Silent — don't reveal whether the email exists
    } finally {
      setSent(true)
      setLoading(false)
    }
  }

  return (
    <div className="border border-input rounded-md p-3 space-y-3 bg-muted/30">
      <div className="flex items-center gap-2">
        <Mail className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium">Reset PIN via Email</span>
      </div>
      {sent ? (
        <div className="flex items-start gap-2 text-sm text-green-700 bg-green-50 dark:text-green-400 dark:bg-green-950/30 p-3 rounded-md">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>If the email matches your account, a reset link has been sent. It expires in 15 minutes.</span>
        </div>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Enter your account email to receive a PIN reset link.
          </p>
          <Input
            type="email"
            placeholder="your.email@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !loading) void send() }}
            disabled={loading}
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => { setOpen(false); setEmail('') }}
              disabled={loading}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button size="sm" onClick={send} disabled={loading || !email} className="flex-1">
              {loading ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                  Sending...
                </>
              ) : (
                'Send Reset Link'
              )}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
