import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  HardDrive,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { toast } from 'sonner'
import { setupApi, type SetupStatus } from '@/api/setup'
import { userApi } from '@/api'
import { useAuth } from '@/contexts/auth-context'
import { formatFileSize } from '@/utils/format'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

const GB = 1024 * 1024 * 1024
const QUOTA_PRESETS = [
  { label: '不限制', gb: '' },
  { label: '10 GB', gb: '10' },
  { label: '50 GB', gb: '50' },
  { label: '100 GB', gb: '100' },
  { label: '500 GB', gb: '500' },
]

export default function SetupWizardPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [checking, setChecking] = useState(true)
  const [status, setStatus] = useState<SetupStatus | null>(null)
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [submitting, setSubmitting] = useState(false)

  // Step 1: Super Admin account
  const [username, setUsername] = useState('admin')
  const [email, setEmail] = useState('')
  const [nickname, setNickname] = useState('Administrator')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Step 2: Initial Workspace & Quota
  const [workspaceName, setWorkspaceName] = useState('默认工作空间')
  const [workspaceSlug, setWorkspaceSlug] = useState('default-workspace')
  const [workspaceQuotaGb, setWorkspaceQuotaGb] = useState('')

  // Step 3: Global Site Policies
  const [allowRegister, setAllowRegister] = useState(true)
  const [defaultWorkspaceQuotaGb, setDefaultWorkspaceQuotaGb] = useState('10')

  useEffect(() => {
    setupApi
      .getStatus()
      .then((res) => {
        if (res.initialized) {
          navigate('/login', { replace: true })
          return
        }
        setStatus(res)
      })
      .catch(() => {
        // fallback allow display
      })
      .finally(() => setChecking(false))
  }, [navigate])

  const validateStep1 = () => {
    const u = username.trim()
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(u)) {
      toast.error('用户名需为 3-32 位字母、数字、点、下划线或连字符')
      return false
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error('请输入有效的管理员邮箱地址')
      return false
    }
    if (password.length < 6) {
      toast.error('管理员密码长度不能少于 6 位')
      return false
    }
    if (password !== confirmPassword) {
      toast.error('两次输入的密码不一致')
      return false
    }
    return true
  }

  const validateStep2 = () => {
    if (!workspaceName.trim()) {
      toast.error('请填写首个工作空间名称')
      return false
    }
    if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(workspaceSlug.trim())) {
      toast.error('Slug 需为 3-50 位小写字母、数字或连字符')
      return false
    }
    return true
  }

  const parseGb = (raw: string): number | null => {
    const trimmed = raw.trim()
    if (!trimmed) return null
    const num = Number(trimmed)
    if (Number.isNaN(num) || num <= 0) return null
    return Math.round(num * GB)
  }

  const handleComplete = async () => {
    setSubmitting(true)
    try {
      const res = await setupApi.complete({
        username: username.trim(),
        email: email.trim(),
        nickname: nickname.trim() || username.trim(),
        password,
        workspaceName: workspaceName.trim(),
        workspaceSlug: workspaceSlug.trim().toLowerCase(),
        workspaceQuota: parseGb(workspaceQuotaGb),
        allowRegister,
        defaultWorkspaceQuota: parseGb(defaultWorkspaceQuotaGb),
      })

      const userInfo = await userApi.getUserInfo()
      await login(userInfo, true)
      toast.success('Free FS 初始化完成，欢迎使用！')
      navigate(`/w/${res.workspaceSlug}/`, { replace: true })
    } catch (err: any) {
      if (!err?.handled) toast.error('初始化失败，请检查表单信息')
    } finally {
      setSubmitting(false)
    }
  }

  if (checking) {
    return (
      <div className='flex min-h-svh items-center justify-center bg-background text-sm text-muted-foreground'>
        正在检查系统初始化状态...
      </div>
    )
  }

  const steps = [
    { id: 1, title: '超级管理员', icon: ShieldCheck },
    { id: 2, title: '首个工作空间', icon: Building2 },
    { id: 3, title: '系统策略', icon: SlidersHorizontal },
  ] as const

  return (
    <div className='flex min-h-svh flex-col items-center justify-center bg-background px-4 py-10'>
      <div className='w-full max-w-lg'>
        {/* Brand Header */}
        <div className='mb-8 flex flex-col items-center text-center'>
          <div className='mb-3 flex items-center gap-2.5'>
            <Logo className='size-8 text-brand' />
            <span className='text-xl font-semibold tracking-tight text-foreground'>
              Free FS 3.0
            </span>
          </div>
          <h1 className='text-2xl font-bold tracking-tight text-foreground'>
            首次部署初始化向导
          </h1>
          <p className='mt-1.5 text-sm text-muted-foreground'>
            只需三步完成超管账号、工作空间与默认配额配置，随后自动进入工作台。
          </p>
        </div>

        {/* Stepper */}
        <div className='mb-6 grid grid-cols-3 gap-2'>
          {steps.map((s) => {
            const Icon = s.icon
            const active = step === s.id
            const done = step > s.id
            return (
              <div
                key={s.id}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-brand bg-brand/10 text-brand'
                    : done
                      ? 'border-border bg-card text-foreground'
                      : 'border-border/60 bg-muted/30 text-muted-foreground'
                }`}
              >
                {done ? (
                  <Check className='size-3.5 text-emerald-500' />
                ) : (
                  <Icon className='size-3.5' />
                )}
                <span>{s.title}</span>
              </div>
            )
          })}
        </div>

        {/* Main Card */}
        <div className='rounded-2xl border border-border/80 bg-card p-6 shadow-[var(--cast-card)]'>
          {step === 1 && (
            <div className='space-y-4'>
              <div className='space-y-1.5'>
                <Label htmlFor='setup-username'>超管用户名</Label>
                <Input
                  id='setup-username'
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder='例如 admin'
                />
              </div>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                <div className='space-y-1.5'>
                  <Label htmlFor='setup-email'>管理员邮箱</Label>
                  <Input
                    id='setup-email'
                    type='email'
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder='admin@example.com'
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='setup-nickname'>显示昵称</Label>
                  <Input
                    id='setup-nickname'
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder='Administrator'
                  />
                </div>
              </div>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                <div className='space-y-1.5'>
                  <Label htmlFor='setup-password'>登录密码</Label>
                  <Input
                    id='setup-password'
                    type='password'
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder='至少 6 位字符'
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='setup-confirm'>确认密码</Label>
                  <Input
                    id='setup-confirm'
                    type='password'
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder='再次输入密码'
                  />
                </div>
              </div>

              <div className='flex justify-end pt-2'>
                <Button
                  type='button'
                  className='gap-1.5'
                  onClick={() => {
                    if (validateStep1()) setStep(2)
                  }}
                >
                  <span>下一步</span>
                  <ArrowRight className='size-4' />
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className='space-y-4'>
              <div className='space-y-1.5'>
                <Label htmlFor='setup-ws-name'>首个工作空间名称</Label>
                <Input
                  id='setup-ws-name'
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder='例如：研发团队空间'
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='setup-ws-slug'>空间标识（URL / WebDAV 路径）</Label>
                <Input
                  id='setup-ws-slug'
                  value={workspaceSlug}
                  onChange={(e) => setWorkspaceSlug(e.target.value.toLowerCase())}
                  placeholder='default-workspace'
                  className='font-mono text-sm'
                />
                <p className='text-[11px] text-muted-foreground'>
                  挂载地址将生成为 <code className='font-mono'>/dav/{workspaceSlug || 'default-workspace'}/</code>
                </p>
              </div>
              <div className='space-y-2'>
                <div className='flex items-center justify-between'>
                  <Label>本空间存储配额（可选）</Label>
                  {status && status.localDiskTotalBytes > 0 && (
                    <span className='inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground'>
                      <HardDrive className='size-3 text-brand' />
                      本地磁盘可用 {formatFileSize(status.localDiskUsableBytes)} / 共{' '}
                      {formatFileSize(status.localDiskTotalBytes)}
                    </span>
                  )}
                </div>
                <div className='flex flex-wrap gap-1.5'>
                  {QUOTA_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type='button'
                      onClick={() => setWorkspaceQuotaGb(p.gb)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        workspaceQuotaGb.trim() === p.gb
                          ? 'border-brand bg-brand/10 text-brand'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className='relative w-48'>
                  <Input
                    type='number'
                    min='0'
                    step='any'
                    placeholder='留空表示不限制'
                    value={workspaceQuotaGb}
                    onChange={(e) => setWorkspaceQuotaGb(e.target.value)}
                    className='pr-10 font-mono text-sm'
                  />
                  <span className='pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground'>
                    GB
                  </span>
                </div>
              </div>

              <div className='flex items-center justify-between pt-2'>
                <Button
                  type='button'
                  variant='outline'
                  className='gap-1.5'
                  onClick={() => setStep(1)}
                >
                  <ArrowLeft className='size-4' />
                  <span>上一步</span>
                </Button>
                <Button
                  type='button'
                  className='gap-1.5'
                  onClick={() => {
                    if (validateStep2()) setStep(3)
                  }}
                >
                  <span>下一步</span>
                  <ArrowRight className='size-4' />
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className='space-y-5'>
              <div className='flex items-center justify-between gap-4 rounded-xl border border-border/80 bg-muted/20 p-4'>
                <div className='space-y-0.5'>
                  <div className='text-sm font-medium text-foreground'>
                    开放外部公开注册
                  </div>
                  <div className='text-xs text-muted-foreground'>
                    关闭后登录页隐藏注册入口，仅允许通过管理员邮件邀请注册账号。
                  </div>
                </div>
                <Switch
                  checked={allowRegister}
                  onCheckedChange={setAllowRegister}
                />
              </div>

              <div className='space-y-2'>
                <Label>新建工作空间默认配额</Label>
                <p className='text-xs text-muted-foreground'>
                  后续其他用户注册并创建工作空间时自动分配的初始容量上限（随时可在「系统管理」调整）。
                </p>
                <div className='flex flex-wrap gap-1.5'>
                  {QUOTA_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type='button'
                      onClick={() => setDefaultWorkspaceQuotaGb(p.gb)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        defaultWorkspaceQuotaGb.trim() === p.gb
                          ? 'border-brand bg-brand/10 text-brand'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className='relative w-48'>
                  <Input
                    type='number'
                    min='0'
                    step='any'
                    placeholder='留空表示不限制'
                    value={defaultWorkspaceQuotaGb}
                    onChange={(e) => setDefaultWorkspaceQuotaGb(e.target.value)}
                    className='pr-10 font-mono text-sm'
                  />
                  <span className='pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground'>
                    GB
                  </span>
                </div>
              </div>

              <div className='flex items-center justify-between pt-2'>
                <Button
                  type='button'
                  variant='outline'
                  className='gap-1.5'
                  disabled={submitting}
                  onClick={() => setStep(2)}
                >
                  <ArrowLeft className='size-4' />
                  <span>上一步</span>
                </Button>
                <Button
                  type='button'
                  disabled={submitting}
                  onClick={() => void handleComplete()}
                  className='gap-1.5'
                >
                  <Check className='size-4' />
                  <span>{submitting ? '正在初始化...' : '完成初始化并进入工作台'}</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
