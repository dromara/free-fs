import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle2,
  HardDrive,
  RefreshCw,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react'
import dayjs from 'dayjs'
import { toast } from 'sonner'
import {
  adminApi,
  type AdminOverview,
  type AdminUserItem,
  type AdminWorkspaceItem,
} from '@/api/admin'
import type { PageResult } from '@/types/permission'
import { formatFileSize } from '@/utils/format'
import { useAuth } from '@/contexts/auth-context'
import { NoPermission } from '@/components/no-permission'
import { SimplePagination } from '@/components/data-table/pagination'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { QuotaWakeSlider } from '@/components/ui/quota-wake-slider'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  SettingsPageDescription,
  SettingsPageTitle,
} from '@/pages/settings/components/settings-page-header'

const GB = 1024 * 1024 * 1024

export default function SystemAdminPage() {
  const { user: currentUser } = useAuth()
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [loading, setLoading] = useState(false)

  // Workspaces tab state
  const [wsPage, setWsPage] = useState(1)
  const [wsPageSize, setWsPageSize] = useState(10)
  const [wsKeywordInput, setWsKeywordInput] = useState('')
  const [wsKeyword, setWsKeyword] = useState('')
  const [wsData, setWsData] = useState<PageResult<AdminWorkspaceItem>>({
    total: 0,
    records: [],
  })

  // Users tab state
  const [userPage, setUserPage] = useState(1)
  const [userPageSize, setUserPageSize] = useState(10)
  const [userKeywordInput, setUserKeywordInput] = useState('')
  const [userKeyword, setUserKeyword] = useState('')
  const [userData, setUserData] = useState<PageResult<AdminUserItem>>({
    total: 0,
    records: [],
  })

  // Quota modal state
  const [quotaTarget, setQuotaTarget] = useState<AdminWorkspaceItem | null>(null)
  const [quotaGb, setQuotaGb] = useState('')
  const [savingQuota, setSavingQuota] = useState(false)

  // System settings tab state
  const [allowRegister, setAllowRegister] = useState(true)
  const [defaultWsQuotaGb, setDefaultWsQuotaGb] = useState('')
  const [defaultMemberQuotaGb, setDefaultMemberQuotaGb] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)

  const bytesToGbText = (bytes?: number) => {
    if (!bytes || bytes <= 0) return ''
    const gb = bytes / GB
    return Number.isInteger(gb) ? String(gb) : gb.toFixed(2)
  }

  const fetchOverview = useCallback(async () => {
    try {
      const data = await adminApi.getOverview()
      setOverview(data)
      setAllowRegister(data.allowRegister)
      setDefaultWsQuotaGb(bytesToGbText(data.defaultWorkspaceQuota))
      setDefaultMemberQuotaGb(bytesToGbText(data.defaultMemberQuota))
    } catch {
      // handled by interceptor
    }
  }, [])

  const fetchWorkspaces = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminApi.listWorkspaces({
        page: wsPage,
        size: wsPageSize,
        keyword: wsKeyword,
      })
      setWsData(data)
    } finally {
      setLoading(false)
    }
  }, [wsPage, wsPageSize, wsKeyword])

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminApi.listUsers({
        page: userPage,
        size: userPageSize,
        keyword: userKeyword,
      })
      setUserData(data)
    } finally {
      setLoading(false)
    }
  }, [userPage, userPageSize, userKeyword])

  useEffect(() => {
    if (!currentUser?.isSuperAdmin) return
    void fetchOverview()
  }, [currentUser?.isSuperAdmin, fetchOverview])

  useEffect(() => {
    if (!currentUser?.isSuperAdmin) return
    void fetchWorkspaces()
  }, [currentUser?.isSuperAdmin, fetchWorkspaces])

  useEffect(() => {
    if (!currentUser?.isSuperAdmin) return
    void fetchUsers()
  }, [currentUser?.isSuperAdmin, fetchUsers])

  useEffect(() => {
    const t = wsKeywordInput.trim()
    if (t === wsKeyword) return
    const id = window.setTimeout(() => {
      setWsPage(1)
      setWsKeyword(t)
    }, 300)
    return () => window.clearTimeout(id)
  }, [wsKeywordInput, wsKeyword])

  useEffect(() => {
    const t = userKeywordInput.trim()
    if (t === userKeyword) return
    const id = window.setTimeout(() => {
      setUserPage(1)
      setUserKeyword(t)
    }, 300)
    return () => window.clearTimeout(id)
  }, [userKeywordInput, userKeyword])

  if (!currentUser?.isSuperAdmin) {
    return <NoPermission />
  }

  const openQuotaModal = (ws: AdminWorkspaceItem) => {
    setQuotaTarget(ws)
    if (ws.storageQuota && ws.storageQuota > 0) {
      const gb = ws.storageQuota / GB
      setQuotaGb(Number.isInteger(gb) ? String(gb) : gb.toFixed(2))
    } else {
      setQuotaGb('')
    }
  }

  const handleSaveQuota = async () => {
    if (!quotaTarget) return
    const trimmed = quotaGb.trim()
    let bytes: number | null = null
    if (trimmed !== '') {
      const num = Number(trimmed)
      if (Number.isNaN(num) || num <= 0) {
        toast.error('请输入大于 0 的有效容量（GB），留空表示不限制')
        return
      }
      bytes = Math.round(num * GB)
    }
    setSavingQuota(true)
    try {
      await adminApi.updateWorkspaceQuota(quotaTarget.id, bytes)
      toast.success(
        bytes ? '工作空间总配额已更新' : '已将该工作空间配额设为不限制'
      )
      setQuotaTarget(null)
      await Promise.all([fetchWorkspaces(), fetchOverview()])
      window.dispatchEvent(new Event('fs:quota-refresh'))
    } catch (err: any) {
      if (!err?.handled) toast.error('更新空间配额失败')
    } finally {
      setSavingQuota(false)
    }
  }

  const handleToggleUserStatus = async (u: AdminUserItem) => {
    const nextStatus: 0 | 1 = u.status === 0 ? 1 : 0
    try {
      await adminApi.updateUserStatus(u.id, nextStatus)
      toast.success(nextStatus === 1 ? '已禁用该账号并强制下线' : '已重新启用该账号')
      await Promise.all([fetchUsers(), fetchOverview()])
    } catch (err: any) {
      if (!err?.handled) toast.error('更新账号状态失败')
    }
  }

  const handleSaveSystemSettings = async () => {
    const parseGbOrUnlimited = (raw: string) => {
      const t = raw.trim()
      if (!t) return -1
      const num = Number(t)
      if (Number.isNaN(num) || num <= 0) {
        return Number.NaN
      }
      return Math.round(num * GB)
    }
    const wsBytes = parseGbOrUnlimited(defaultWsQuotaGb)
    const memberBytes = parseGbOrUnlimited(defaultMemberQuotaGb)
    if (Number.isNaN(wsBytes) || Number.isNaN(memberBytes)) {
      toast.error('请输入大于 0 的有效配额（GB），留空表示不限制')
      return
    }
    setSavingSettings(true)
    try {
      await adminApi.updateSystemSettings({
        allowRegister,
        defaultWorkspaceQuota: wsBytes,
        defaultMemberQuota: memberBytes,
      })
      toast.success('系统全局设置已保存并立即生效')
      await fetchOverview()
    } catch (err: any) {
      if (!err?.handled) toast.error('保存系统设置失败')
    } finally {
      setSavingSettings(false)
    }
  }

  const refreshAll = () => {
    void fetchOverview()
    void fetchWorkspaces()
    void fetchUsers()
  }

  return (
    <div className='flex h-full flex-1 flex-col overflow-hidden'>
      {/* 顶部标题栏 */}
      <div className='flex w-full flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-3'>
        <div className='min-w-0'>
          <div className='flex items-center gap-2'>
            <SettingsPageTitle>系统管理</SettingsPageTitle>
            <Badge variant='secondary' className='gap-1 text-[11px] font-medium'>
              <Shield className='size-3 text-brand' />
              超级管理员
            </Badge>
          </div>
          <SettingsPageDescription>
            全站存储概览、各工作空间总配额统一分配与注册用户状态管理
          </SettingsPageDescription>
        </div>
        <Button
          type='button'
          variant='outline'
          size='sm'
          className='h-8 gap-1.5 text-compact'
          onClick={refreshAll}
          disabled={loading}
        >
          <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
          <span>刷新</span>
        </Button>
      </div>

      <div className='flex-1 overflow-auto'>
        <div className='w-full space-y-5 px-6 pt-2 pb-6'>
          {/* 全站概览三卡 */}
          <div className='grid grid-cols-1 gap-4 md:grid-cols-3'>
            <div className='rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
              <div className='flex items-center justify-between text-xs text-muted-foreground'>
                <span>全站已用存储</span>
                <div className='flex items-center gap-1.5'>
                  {overview &&
                    overview.localDiskTotalBytes > 0 &&
                    overview.totalAllocatedQuotaBytes >
                      overview.localDiskTotalBytes && (
                      <TooltipProvider delayDuration={150}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className='inline-flex cursor-help items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-amber-600 dark:text-amber-400'>
                              <AlertTriangle className='size-3' />
                              超售{' '}
                              {(
                                overview.totalAllocatedQuotaBytes /
                                overview.localDiskTotalBytes
                              ).toFixed(1)}
                              x
                            </span>
                          </TooltipTrigger>
                          <TooltipContent className='max-w-xs text-xs leading-relaxed'>
                            精简配置模式：已分配配额总和大于宿主机本地磁盘总容量。配额为逻辑上限，本地存储实际写入仍受物理磁盘可用空间与
                            512 MB 安全水位约束（云存储不受本地盘限制）。
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  <HardDrive className='size-4 text-brand' />
                </div>
              </div>
              <div className='mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums'>
                {formatFileSize(overview?.globalUsedBytes ?? 0)}
              </div>
              <div className='mt-1.5 space-y-0.5 text-xs text-muted-foreground'>
                <div>
                  {overview && overview.localDiskTotalBytes > 0
                    ? `物理盘可用 ${formatFileSize(overview.localDiskUsableBytes)} / 共 ${formatFileSize(overview.localDiskTotalBytes)}`
                    : '新空间默认配额：' +
                      (overview && overview.defaultWorkspaceQuota > 0
                        ? formatFileSize(overview.defaultWorkspaceQuota)
                        : '不限制')}
                </div>
                {overview && (
                  <div className='tabular-nums'>
                    已分配配额总和：
                    {overview.totalAllocatedQuotaBytes > 0
                      ? formatFileSize(overview.totalAllocatedQuotaBytes)
                      : '0 B'}
                    {overview.unlimitedWorkspaceCount > 0
                      ? ` · 另有 ${overview.unlimitedWorkspaceCount} 个不限`
                      : ''}
                  </div>
                )}
              </div>
            </div>

            <div className='rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
              <div className='flex items-center justify-between text-xs text-muted-foreground'>
                <span>工作空间总数</span>
                <Building2 className='size-4 text-brand' />
              </div>
              <div className='mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums'>
                {overview?.totalWorkspaces ?? 0}
              </div>
              <div className='mt-1.5 text-xs text-muted-foreground'>
                默认空间配额：
                {overview && overview.defaultWorkspaceQuota > 0
                  ? formatFileSize(overview.defaultWorkspaceQuota)
                  : '不限制'}
              </div>
            </div>

            <div className='rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
              <div className='flex items-center justify-between text-xs text-muted-foreground'>
                <span>全站注册用户</span>
                <Users className='size-4 text-brand' />
              </div>
              <div className='mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums'>
                {overview?.totalUsers ?? 0}
                <span className='ml-2 text-xs font-normal text-muted-foreground'>
                  （正常 {overview?.activeUsers ?? 0}）
                </span>
              </div>
              <div className='mt-1.5 text-xs text-muted-foreground'>
                OIDC 单点登录：
                {overview?.oidcEnabled ? `已启用（${overview.oidcDisplayName}）` : '未启用'}
              </div>
            </div>
          </div>

          {/* 主管理区域 */}
          <Tabs defaultValue='workspaces' className='w-full'>
            <TabsList>
              <TabsTrigger value='workspaces'>
                工作空间与配额 ({wsData.total})
              </TabsTrigger>
              <TabsTrigger value='users'>
                全站用户 ({userData.total})
              </TabsTrigger>
              <TabsTrigger value='settings'>系统设置</TabsTrigger>
            </TabsList>

            <TabsContent value='workspaces' className='mt-4'>
              <div className='overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
                <div className='mb-3.5 flex flex-wrap items-center gap-2'>
                  <div className='relative w-full sm:w-72'>
                    <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
                    <Input
                      placeholder='搜索空间名称、Slug 或所有者...'
                      value={wsKeywordInput}
                      onChange={(e) => setWsKeywordInput(e.target.value)}
                      className='h-8 bg-background pr-7 pl-8 text-compact shadow-none'
                    />
                    {wsKeywordInput && (
                      <button
                        type='button'
                        onClick={() => {
                          setWsKeywordInput('')
                          setWsKeyword('')
                          setWsPage(1)
                        }}
                        className='absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground'
                      >
                        <X className='size-3.5' />
                      </button>
                    )}
                  </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>工作空间</TableHead>
                      <TableHead>所有者</TableHead>
                      <TableHead>成员数</TableHead>
                      <TableHead>存储用量 / 总配额</TableHead>
                      <TableHead>创建时间</TableHead>
                      <TableHead className='w-16 text-right'>操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {wsData.records.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className='py-8 text-center text-muted-foreground'
                        >
                          暂无匹配的工作空间
                        </TableCell>
                      </TableRow>
                    ) : (
                      wsData.records.map((ws) => {
                        const used = ws.usedStorage ?? 0
                        const limit =
                          ws.storageQuota && ws.storageQuota > 0
                            ? ws.storageQuota
                            : null
                        const rawPct = limit
                          ? Math.min(100, (used / limit) * 100)
                          : 0
                        const pctText = !limit
                          ? null
                          : rawPct === 0
                            ? '0%'
                            : rawPct < 0.1
                              ? '<0.1%'
                              : rawPct < 10
                                ? `${rawPct.toFixed(1)}%`
                                : `${Math.round(rawPct)}%`
                        return (
                          <TableRow key={ws.id}>
                            <TableCell>
                              <div className='font-medium text-foreground'>
                                {ws.name}
                              </div>
                              <div className='font-mono text-xs text-muted-foreground'>
                                /{ws.slug}
                              </div>
                            </TableCell>
                            <TableCell className='text-xs text-foreground'>
                              {ws.ownerNickname || ws.ownerUsername || ws.ownerId}
                            </TableCell>
                            <TableCell className='font-mono text-xs text-muted-foreground'>
                              {ws.memberCount}
                            </TableCell>
                            <TableCell>
                              <div className='min-w-[165px] space-y-1'>
                                <div className='flex items-center justify-between gap-2 font-mono text-xs text-foreground tabular-nums'>
                                  <span>
                                    {formatFileSize(used)}
                                    <span className='text-muted-foreground'>
                                      {' / '}
                                      {limit ? formatFileSize(limit) : '不限制'}
                                    </span>
                                  </span>
                                  {pctText && (
                                    <span className='text-[11px] text-muted-foreground'>
                                      {pctText}
                                    </span>
                                  )}
                                </div>
                                {limit ? (
                                  <div className='h-1.5 w-full overflow-hidden rounded-full bg-muted'>
                                    <div
                                      className={`h-full rounded-full ${
                                        rawPct >= 95
                                          ? 'bg-destructive'
                                          : rawPct >= 85
                                            ? 'bg-amber-500'
                                            : 'bg-brand'
                                      }`}
                                      style={{
                                        width: `${used > 0 ? Math.max(rawPct, 1.5) : 0}%`,
                                      }}
                                    />
                                  </div>
                                ) : null}
                              </div>
                            </TableCell>
                            <TableCell className='text-xs text-muted-foreground'>
                              {ws.createdAt
                                ? dayjs(ws.createdAt).format('YYYY-MM-DD HH:mm')
                                : '—'}
                            </TableCell>
                            <TableCell className='text-right'>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant='ghost'
                                      size='icon'
                                      className='size-8 text-muted-foreground hover:text-foreground'
                                      onClick={() => openQuotaModal(ws)}
                                      aria-label='分配空间配额'
                                    >
                                      <HardDrive className='size-4' />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>分配空间总配额</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>

                {wsData.total > 0 && (
                  <div className='mt-4'>
                    <SimplePagination
                      page={wsPage}
                      totalPages={Math.max(1, Math.ceil(wsData.total / wsPageSize))}
                      total={wsData.total}
                      pageSize={wsPageSize}
                      onPageChange={setWsPage}
                      onPageSizeChange={(s) => {
                        setWsPageSize(s)
                        setWsPage(1)
                      }}
                    />
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value='users' className='mt-4'>
              <div className='overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
                <div className='mb-3.5 flex flex-wrap items-center gap-2'>
                  <div className='relative w-full sm:w-72'>
                    <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
                    <Input
                      placeholder='搜索用户名、昵称或邮箱...'
                      value={userKeywordInput}
                      onChange={(e) => setUserKeywordInput(e.target.value)}
                      className='h-8 bg-background pr-7 pl-8 text-compact shadow-none'
                    />
                    {userKeywordInput && (
                      <button
                        type='button'
                        onClick={() => {
                          setUserKeywordInput('')
                          setUserKeyword('')
                          setUserPage(1)
                        }}
                        className='absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground'
                      >
                        <X className='size-3.5' />
                      </button>
                    )}
                  </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>用户</TableHead>
                      <TableHead>状态</TableHead>
                      <TableHead>加入空间</TableHead>
                      <TableHead>注册时间</TableHead>
                      <TableHead>最后登录</TableHead>
                      <TableHead className='w-16 text-right'>操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {userData.records.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className='py-8 text-center text-muted-foreground'
                        >
                          暂无匹配用户
                        </TableCell>
                      </TableRow>
                    ) : (
                      userData.records.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell>
                            <div className='flex items-center gap-3'>
                              <Avatar className='h-8 w-8'>
                                {u.avatar && <AvatarImage src={u.avatar} />}
                                <AvatarFallback className='text-xs'>
                                  {(u.nickname || u.username).slice(0, 2).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div className='min-w-0'>
                                <div className='flex items-center gap-1.5 text-sm font-medium text-foreground'>
                                  <span className='truncate'>
                                    {u.nickname || u.username}
                                  </span>
                                  {u.isSuperAdmin && (
                                    <Badge
                                      variant='secondary'
                                      className='px-1.5 py-0 text-[10px]'
                                    >
                                      超管
                                    </Badge>
                                  )}
                                </div>
                                <div className='truncate text-xs text-muted-foreground'>
                                  @{u.username} · {u.email}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={u.status === 0 ? 'outline' : 'destructive'}
                              className='font-normal'
                            >
                              {u.status === 0 ? '正常' : '已禁用'}
                            </Badge>
                          </TableCell>
                          <TableCell className='font-mono text-xs text-muted-foreground'>
                            {u.workspaceCount}
                          </TableCell>
                          <TableCell className='text-xs text-muted-foreground'>
                            {u.createdAt
                              ? dayjs(u.createdAt).format('YYYY-MM-DD HH:mm')
                              : '—'}
                          </TableCell>
                          <TableCell className='text-xs text-muted-foreground'>
                            {u.lastLoginAt
                              ? dayjs(u.lastLoginAt).format('YYYY-MM-DD HH:mm')
                              : '—'}
                          </TableCell>
                          <TableCell className='text-right'>
                            {!u.isSuperAdmin && u.id !== currentUser.id && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant='ghost'
                                      size='icon'
                                      className={
                                        u.status === 0
                                          ? 'size-8 text-muted-foreground hover:bg-danger-soft hover:text-danger-text'
                                          : 'size-8 text-muted-foreground hover:text-emerald-600'
                                      }
                                      onClick={() => void handleToggleUserStatus(u)}
                                      aria-label={
                                        u.status === 0 ? '禁用账号' : '启用账号'
                                      }
                                    >
                                      {u.status === 0 ? (
                                        <Ban className='size-4' />
                                      ) : (
                                        <CheckCircle2 className='size-4' />
                                      )}
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    {u.status === 0 ? '禁用账号' : '启用账号'}
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>

                {userData.total > 0 && (
                  <div className='mt-4'>
                    <SimplePagination
                      page={userPage}
                      totalPages={Math.max(
                        1,
                        Math.ceil(userData.total / userPageSize)
                      )}
                      total={userData.total}
                      pageSize={userPageSize}
                      onPageChange={setUserPage}
                      onPageSizeChange={(s) => {
                        setUserPageSize(s)
                        setUserPage(1)
                      }}
                    />
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value='settings' className='mt-4'>
              <div className='space-y-6 rounded-2xl border border-border/80 bg-card p-6 shadow-[var(--cast-card)]'>
                <div className='flex items-center justify-between gap-6 border-b border-border/70 pb-5'>
                  <div className='space-y-1'>
                    <div className='text-sm font-semibold text-foreground'>
                      开放外部公开注册
                    </div>
                    <p className='text-xs text-muted-foreground'>
                      关闭后登录页自动隐藏「立即注册」入口，仅允许通过工作空间邮件邀请链接注册新账号。
                    </p>
                  </div>
                  <Switch
                    checked={allowRegister}
                    onCheckedChange={setAllowRegister}
                    disabled={savingSettings}
                  />
                </div>

                <div className='grid grid-cols-1 gap-6 border-b border-border/70 pb-5 md:grid-cols-2'>
                  <div className='space-y-2'>
                    <Label>新建工作空间默认配额</Label>
                    <p className='text-xs text-muted-foreground'>
                      用户新创建工作空间时自动分配的总容量上限（可拖动刻度或点击「不限制」）。
                    </p>
                    <QuotaWakeSlider
                      value={defaultWsQuotaGb}
                      onChange={setDefaultWsQuotaGb}
                      preset='workspace'
                      disabled={savingSettings}
                    />
                    {overview &&
                      overview.localDiskTotalBytes > 0 &&
                      defaultWsQuotaGb.trim() !== '' &&
                      Number(defaultWsQuotaGb) * GB >
                        overview.localDiskTotalBytes && (
                        <p className='flex items-start gap-1.5 pt-1 text-xs text-amber-600 dark:text-amber-400'>
                          <AlertTriangle className='mt-0.5 size-3.5 shrink-0' />
                          <span>
                            高于本地物理盘总容量（
                            {formatFileSize(overview.localDiskTotalBytes)}
                            ），将按精简配置运行，本地写入仍受真实磁盘可用空间约束（云存储不受此限）。
                          </span>
                        </p>
                      )}
                  </div>

                  <div className='space-y-2'>
                    <Label>新加入成员默认个人配额</Label>
                    <p className='text-xs text-muted-foreground'>
                      成员加入工作空间时的默认个人容量上限（空间管理员可单独调整）。
                    </p>
                    <QuotaWakeSlider
                      value={defaultMemberQuotaGb}
                      onChange={setDefaultMemberQuotaGb}
                      preset='member'
                      disabled={savingSettings}
                    />
                  </div>
                </div>

                <div className='flex items-center justify-between gap-4'>
                  <span className='text-xs text-muted-foreground'>
                    配置将实时写入数据库 <code className='font-mono'>sys_config</code>，无需重启服务。
                  </span>
                  <Button
                    type='button'
                    disabled={savingSettings}
                    onClick={() => void handleSaveSystemSettings()}
                  >
                    {savingSettings ? '保存中...' : '保存系统设置'}
                  </Button>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* 分配工作空间总配额弹窗 */}
      <Dialog
        open={!!quotaTarget}
        onOpenChange={(open) => !open && setQuotaTarget(null)}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>分配工作空间总配额</DialogTitle>
            <DialogDescription>
              为工作空间{' '}
              <span className='font-medium text-foreground'>
                {quotaTarget?.name}
              </span>{' '}
              设置存储上限（当前已用{' '}
              {formatFileSize(quotaTarget?.usedStorage ?? 0)}）。
            </DialogDescription>
          </DialogHeader>
          <div className='py-2'>
            <QuotaWakeSlider
              value={quotaGb}
              onChange={setQuotaGb}
              preset='workspace'
              disabled={savingQuota}
            />
          </div>
          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              disabled={savingQuota}
              onClick={() => setQuotaTarget(null)}
            >
              取消
            </Button>
            <Button
              type='button'
              disabled={savingQuota}
              onClick={() => void handleSaveQuota()}
            >
              {savingQuota ? '保存中...' : '保存配额'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
