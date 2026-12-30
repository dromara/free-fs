import { useState, useEffect, useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import {
  HardDrive,
  RefreshCw,
  UserPlus,
  UserMinus,
  Search,
  X,
} from 'lucide-react'
import { formatFileSize } from '@/utils/format'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { SimplePagination } from '@/components/data-table/pagination'
import dayjs from 'dayjs'
import { workspaceApi } from '@/api/workspace'
import { roleApi } from '@/api/role'
import { usePermission } from '@/hooks/use-permission'
import { useAuth } from '@/contexts/auth-context'
import { useWorkspaceStore } from '@/store/workspace'
import type { WorkspaceMember, WorkspaceInvitation } from '@/types/workspace'
import type { PageResult } from '@/types/permission'
import type { RoleListItem } from '@/types/role'
import {
  SettingsPageDescription,
  SettingsPageTitle,
} from '../components/settings-page-header'
import { InviteDialog } from './invite-dialog'
import { RoleOptionLabel } from './role-option-label'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/components/ui/avatar'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { QuotaWakeSlider } from '@/components/ui/quota-wake-slider'

const DEFAULT_PAGE_SIZE = 10

export function SettingsMembers() {
  const { t } = useTranslation('settings')
  const { t: tc } = useTranslation('common')
  const { hasPermission } = usePermission()
  const { user: currentUser, activateWorkspace } = useAuth()
  const workspaces = useWorkspaceStore((s) => s.workspaces)
  const currentWorkspaceId = useWorkspaceStore((s) => s.currentWorkspaceId)
  const currentWorkspace = workspaces.find((w) => w.id === currentWorkspaceId)
  const canManageMembers = hasPermission('member:manage')
  const canInvite = canManageMembers
  const canCancelInvitation = canManageMembers
  const canUpdateRole = canManageMembers
  const canDeleteUser = canManageMembers
  const canShowActions = canManageMembers

  const [members, setMembers] = useState<PageResult<WorkspaceMember>>({
    total: 0,
    records: [],
  })
  const [roles, setRoles] = useState<RoleListItem[]>([])
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)

  const [removeTarget, setRemoveTarget] = useState<WorkspaceMember | null>(null)
  const [quotaTarget, setQuotaTarget] = useState<WorkspaceMember | null>(null)
  const [memberQuotaGb, setMemberQuotaGb] = useState('')
  const [savingMemberQuota, setSavingMemberQuota] = useState(false)

  const GB = 1024 * 1024 * 1024
  const [wsQuotaBytes, setWsQuotaBytes] = useState<number | null>(null)

  useEffect(() => {
    if (!currentWorkspaceId) return
    workspaceApi
      .getCurrent()
      .then((d) =>
        setWsQuotaBytes(
          typeof d.storageQuota === 'number' && d.storageQuota > 0
            ? d.storageQuota
            : null
        )
      )
      .catch(() => {})
  }, [currentWorkspaceId])

  const openQuotaDialog = (member: WorkspaceMember) => {
    setQuotaTarget(member)
    if (member.storageQuota && member.storageQuota > 0) {
      const gb = member.storageQuota / GB
      setMemberQuotaGb(Number.isInteger(gb) ? String(gb) : gb.toFixed(2))
    } else {
      setMemberQuotaGb('')
    }
  }

  const handleSaveMemberQuota = async () => {
    if (!quotaTarget) return
    const trimmed = memberQuotaGb.trim()
    let quotaBytes: number | null = null
    if (trimmed !== '') {
      const num = Number(trimmed)
      if (Number.isNaN(num) || num <= 0) {
        toast.error('请输入大于 0 的有效配额（GB），留空表示不限制')
        return
      }
      quotaBytes = Math.round(num * GB)
    }
    setSavingMemberQuota(true)
    try {
      await workspaceApi.updateMemberQuota(quotaTarget.userId, quotaBytes)
      toast.success(
        quotaBytes ? '成员存储配额已更新' : '已将该成员配额设为不限制'
      )
      setQuotaTarget(null)
      fetchMembers()
      window.dispatchEvent(new Event('fs:quota-refresh'))
    } catch (err: any) {
      if (!err?.handled) toast.error('更新成员存储配额失败')
    } finally {
      setSavingMemberQuota(false)
    }
  }

  type InviteStatusInfo = {
    label: string
    variant: 'default' | 'secondary' | 'destructive' | 'outline'
  }

  const invitationStatusMap = useMemo((): Record<number, InviteStatusInfo> => {
    return {
      0: { label: t('members.inviteStatus.pending'), variant: 'outline' },
      1: { label: t('members.inviteStatus.accepted'), variant: 'default' },
      2: { label: t('members.inviteStatus.expired'), variant: 'secondary' },
      3: { label: t('members.inviteStatus.cancelled'), variant: 'destructive' },
    }
  }, [t])

  const fetchMembers = useCallback(async () => {
    setLoading(true)
    try {
      const data = await workspaceApi.getMembers({
        page,
        size: pageSize,
        keyword: keyword || undefined,
      })
      setMembers(data)
    } catch (err: any) {
      if (!err?.handled) toast.error(t('members.listFailed'))
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, keyword, t])

  const fetchRoles = useCallback(async () => {
    try {
      const data = await roleApi.list()
      setRoles(data)
    } catch {
      // silently fail
    }
  }, [])

  const fetchInvitations = useCallback(async () => {
    try {
      const data = await workspaceApi.getInvitations()
      setInvitations(data)
    } catch {
      // silently fail
    }
  }, [])

  useEffect(() => {
    const trimmed = keywordInput.trim()
    if (trimmed === keyword) return
    const timer = window.setTimeout(() => {
      setPage(1)
      setKeyword(trimmed)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [keywordInput, keyword])

  useEffect(() => {
    fetchMembers()
  }, [fetchMembers])

  useEffect(() => {
    fetchRoles()
    fetchInvitations()
  }, [fetchRoles, fetchInvitations])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = keywordInput.trim()
    if (trimmed !== keyword) {
      setPage(1)
      setKeyword(trimmed)
    } else if (page === 1) {
      fetchMembers()
    } else {
      setPage(1)
    }
  }

  const handleRoleChange = async (userId: string, roleId: number) => {
    try {
      await workspaceApi.updateMemberRole(userId, roleId)
      toast.success(t('members.roleUpdated'))
      fetchMembers()

      if (userId === currentUser?.id) {
        const wsId = useWorkspaceStore.getState().currentWorkspaceId
        if (wsId) await activateWorkspace(wsId)
      }
    } catch (err: any) {
      if (!err?.handled) toast.error(t('members.roleUpdateFailed'))
    }
  }

  const handleRemoveMember = async () => {
    if (!removeTarget) return
    try {
      await workspaceApi.removeMember(removeTarget.userId)
      toast.success(t('members.removed'))
      setRemoveTarget(null)
      fetchMembers()
    } catch (err: any) {
      if (!err?.handled) toast.error(t('members.removeFailed'))
    }
  }

  const handleCancelInvitation = async (id: string) => {
    try {
      await workspaceApi.deleteInvitation(id)
      toast.success(t('members.inviteCancelled'))
      fetchInvitations()
    } catch (err: any) {
      if (!err?.handled) toast.error(t('members.actionFailed'))
    }
  }

  const totalPages = Math.ceil(members.total / pageSize)
  const isSelf = (userId: string) => userId === currentUser?.id
  const isOwner = (userId: string) => userId === currentWorkspace?.ownerId

  return (
    <div className='flex h-full flex-col'>
      <div>
        <div className='flex w-full flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-3'>
          <div className='min-w-0'>
            <SettingsPageTitle>{t('members.pageTitle')}</SettingsPageTitle>
            <SettingsPageDescription>
              {t('members.pageDescription')}
            </SettingsPageDescription>
          </div>
          <div className='flex items-center gap-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-compact'
              onClick={() => {
                void fetchMembers()
                void fetchInvitations()
              }}
              disabled={loading}
            >
              <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              <span>{tc('refresh')}</span>
            </Button>
            {canInvite && (
              <Button size='sm' className='h-8' onClick={() => setInviteOpen(true)}>
                <UserPlus className='size-3.5' />
                {t('members.inviteMember')}
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className='flex-1 overflow-auto'>
        <div className='w-full px-6 pt-2 pb-6'>
          <Tabs defaultValue='members' className='w-full'>
            <TabsList>
              <TabsTrigger value='members'>
                {t('members.tabMembers')}
              </TabsTrigger>
              <TabsTrigger value='invitations'>
                {t('members.tabInvitations')}
              </TabsTrigger>
            </TabsList>

        <TabsContent value='members' className='mt-4'>
          <div className='overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
            <form
              onSubmit={handleSearch}
              className='mb-3.5 flex flex-wrap items-center gap-2'
            >
              <div className='relative w-full sm:w-72'>
                <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
                <Input
                  placeholder={t('members.searchPlaceholder')}
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  className='h-8 bg-background pr-7 pl-8 text-compact shadow-none'
                />
                {keywordInput ? (
                  <button
                    type='button'
                    aria-label={tc('close')}
                    onClick={() => {
                      setKeywordInput('')
                      if (keyword) {
                        setPage(1)
                        setKeyword('')
                      }
                    }}
                    className='absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground'
                  >
                    <X className='size-3.5' />
                  </button>
                ) : null}
              </div>
              {(keywordInput || keyword) && (
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  className='h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground'
                  onClick={() => {
                    setKeywordInput('')
                    setKeyword('')
                    setPage(1)
                  }}
                >
                  <span>{tc('reset')}</span>
                  <X className='size-3.5' />
                </Button>
              )}
            </form>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('members.colUser')}</TableHead>
                  <TableHead>{t('members.colRole')}</TableHead>
                  <TableHead>存储用量 / 配额</TableHead>
                  <TableHead>{t('members.colJoined')}</TableHead>
                  {canShowActions && <TableHead className='w-24 text-right' />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && members.records.length === 0 ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <div className='flex items-center gap-3'>
                          <Skeleton className='size-8 rounded-full' />
                          <div className='space-y-1.5'>
                            <Skeleton className='h-3.5 w-24' />
                            <Skeleton className='h-3 w-36' />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Skeleton className='h-5 w-16 rounded-md' />
                      </TableCell>
                      <TableCell>
                        <Skeleton className='h-3.5 w-24' />
                      </TableCell>
                      {canShowActions && (
                        <TableCell>
                          <Skeleton className='ml-auto size-7 rounded-md' />
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                ) : members.records.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canShowActions ? 5 : 4}
                      className='py-8 text-center text-muted-foreground'
                    >
                      {t('members.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  members.records.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <div className='flex items-center gap-3'>
                          <Avatar className='h-8 w-8'>
                            {m.avatar && <AvatarImage src={m.avatar} />}
                            <AvatarFallback className='text-xs'>
                              {(m.nickname || m.username).slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className='min-w-0'>
                            <div className='flex items-center gap-1.5 truncate text-sm font-medium'>
                              {m.nickname || m.username}
                              {isSelf(m.userId) && (
                                <Badge variant='secondary' className='text-xs px-1.5 py-0'>
                                  {t('members.you')}
                                </Badge>
                              )}
                            </div>
                            <div className='truncate text-xs text-muted-foreground'>
                              {m.email}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {canUpdateRole && !isSelf(m.userId) && !isOwner(m.userId) ? (
                          <Select
                            value={String(m.roleId)}
                            onValueChange={(v) =>
                              handleRoleChange(m.userId, Number(v))
                            }
                          >
                            <SelectTrigger
                              className='h-9 w-full max-w-[200px]'
                            >
                              <SelectValue>
                                <span className='truncate text-sm'>{m.roleName}</span>
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent className='max-w-[min(100vw-2rem,22rem)]'>
                              {roles.map((r) => (
                                <SelectItem
                                  key={r.id}
                                  value={String(r.id)}
                                  className='items-start py-1.5 [&>span]:items-start'
                                >
                                  <RoleOptionLabel role={r} compact />
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <div className='flex items-center gap-2'>
                            <Badge variant='outline' className='font-normal'>
                              {m.roleName}
                            </Badge>
                            {isOwner(m.userId) && (
                              <Badge variant='secondary' className='text-xs px-1.5 py-0'>
                                所有者
                              </Badge>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const used = m.usedStorage ?? 0
                          const limit =
                            m.storageQuota && m.storageQuota > 0
                              ? m.storageQuota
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
                            <div className='min-w-[155px] space-y-1'>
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
                          )
                        })()}
                      </TableCell>
                      <TableCell className='text-xs text-muted-foreground'>
                        {m.joinedAt
                          ? dayjs(m.joinedAt).format('YYYY-MM-DD HH:mm')
                          : '—'}
                      </TableCell>
                      {canShowActions && (
                        <TableCell className='text-right'>
                          <div className='inline-flex items-center justify-end gap-1'>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant='ghost'
                                    size='icon'
                                    className='size-8 text-muted-foreground hover:text-foreground'
                                    onClick={() => openQuotaDialog(m)}
                                    aria-label='调整存储配额'
                                  >
                                    <HardDrive className='size-4' />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>调整存储配额</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                            {!isSelf(m.userId) && !isOwner(m.userId) && canDeleteUser && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant='ghost'
                                      size='icon'
                                      className='size-8 text-muted-foreground hover:bg-danger-soft hover:text-danger-text'
                                      onClick={() => setRemoveTarget(m)}
                                      aria-label={t('members.removeMember')}
                                    >
                                      <UserMinus className='size-4' />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    {t('members.removeMember')}
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {members.total > 0 && (
            <SimplePagination
              className='mt-4 px-1'
              page={page}
              totalPages={totalPages}
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
              summary={t('members.totalMembers', { count: members.total })}
              onPageChange={setPage}
              disabled={loading}
            />
          )}
        </TabsContent>

        <TabsContent value='invitations'>
          <div className='mt-4 overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('members.colEmail')}</TableHead>
                  <TableHead>{t('members.colRole')}</TableHead>
                  <TableHead>{t('members.colStatus')}</TableHead>
                  <TableHead>{t('members.colInvitedAt')}</TableHead>
                  {canCancelInvitation && <TableHead className='w-12' />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canCancelInvitation ? 5 : 4}
                      className='py-8 text-center text-muted-foreground'
                    >
                      {t('members.emptyInvites')}
                    </TableCell>
                  </TableRow>
                ) : (
                  invitations.map((inv) => {
                    const statusInfo = invitationStatusMap[inv.status] ?? {
                      label: t('members.inviteStatus.unknown'),
                      variant: 'outline' as const,
                    }
                    return (
                      <TableRow key={inv.id}>
                        <TableCell className='text-sm'>{inv.email}</TableCell>
                        <TableCell>
                          <Badge variant='outline'>
                            {inv.roleName ||
                              t('members.roleFallback', { id: inv.roleId })}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusInfo.variant}>
                            {statusInfo.label}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-xs text-muted-foreground'>
                          {dayjs(inv.createdAt).format('YYYY-MM-DD HH:mm')}
                        </TableCell>
                        {canCancelInvitation && (
                          <TableCell className='text-right'>
                            {inv.status === 0 && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant='ghost'
                                      size='icon'
                                      className='size-8 text-muted-foreground hover:bg-danger-soft hover:text-danger-text'
                                      onClick={() => handleCancelInvitation(inv.id)}
                                      aria-label={t('members.cancelInvite')}
                                    >
                                      <X className='size-4' />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    {t('members.cancelInvite')}
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
        </div>
      </div>

      <InviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        roles={roles}
        onSuccess={() => {
          fetchInvitations()
        }}
      />

      <Dialog
        open={!!quotaTarget}
        onOpenChange={(open) => !open && setQuotaTarget(null)}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>调整成员存储配额</DialogTitle>
            <DialogDescription>
              为成员{' '}
              <span className='font-medium text-foreground'>
                {quotaTarget?.nickname || quotaTarget?.username}
              </span>{' '}
              设置当前工作空间内的存储上限（已用{' '}
              {formatFileSize(quotaTarget?.usedStorage ?? 0)}）。
            </DialogDescription>
          </DialogHeader>
          <div className='py-2'>
            <QuotaWakeSlider
              value={memberQuotaGb}
              onChange={setMemberQuotaGb}
              preset='member'
              maxGb={wsQuotaBytes ? wsQuotaBytes / GB : null}
              disabled={savingMemberQuota}
            />
          </div>
          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              disabled={savingMemberQuota}
              onClick={() => setQuotaTarget(null)}
            >
              {t('account.cancel')}
            </Button>
            <Button
              type='button'
              disabled={savingMemberQuota}
              onClick={() => void handleSaveMemberQuota()}
            >
              {savingMemberQuota ? '保存中...' : '保存配额'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!removeTarget}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('members.confirmRemoveTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('members.confirmRemoveDesc', {
                name:
                  removeTarget?.nickname || removeTarget?.username || '',
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('account.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
              onClick={handleRemoveMember}
            >
              {t('members.confirmRemove')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
