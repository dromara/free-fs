import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Plus, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { roleApi } from '@/api/role'
import { permissionApi } from '@/api/permission'
import { usePermission } from '@/hooks/use-permission'
import type { RoleListItem } from '@/types/role'
import type { PermissionDef } from '@/types/permission'
import {
  SettingsPageDescription,
  SettingsPageTitle,
} from '../components/settings-page-header'
import { RoleDialog } from './role-dialog'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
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

function isPresetRole(r: RoleListItem) {
  if (r.roleType === 0) return true
  if (r.roleType === 1) return false
  return ['admin', 'member', 'viewer'].includes(r.roleCode)
}

export function SettingsRoles() {
  const { t } = useTranslation('settings')
  const { t: tc } = useTranslation('common')
  const { hasPermission } = usePermission()
  const canManageRoles = hasPermission('member:manage')
  const canCreateRole = canManageRoles
  const canUpdateRole = canManageRoles
  const canDeleteRole = canManageRoles

  const [roles, setRoles] = useState<RoleListItem[]>([])
  const [permissionDefs, setPermissionDefs] = useState<PermissionDef[]>([])
  const [loading, setLoading] = useState(false)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingRole, setEditingRole] = useState<RoleListItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<RoleListItem | null>(null)

  const presetRoles = roles.filter(isPresetRole)
  const customRoles = roles.filter((r) => !isPresetRole(r))

  const fetchRoles = useCallback(async () => {
    setLoading(true)
    try {
      const data = await roleApi.list()
      setRoles(data)
    } catch (err: any) {
      if (!err?.handled) toast.error(t('roles.listFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  const fetchPermissionDefs = useCallback(async () => {
    try {
      const data = await permissionApi.list()
      setPermissionDefs(data)
    } catch (err: any) {
      if (!err?.handled) toast.error(t('roles.permListFailed'))
    }
  }, [t])

  useEffect(() => {
    fetchRoles()
    fetchPermissionDefs()
  }, [fetchRoles, fetchPermissionDefs])

  const handleCreate = () => {
    setEditingRole(null)
    setDialogOpen(true)
  }

  const handleEdit = (role: RoleListItem) => {
    if (isPresetRole(role)) return
    setEditingRole(role)
    setDialogOpen(true)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await roleApi.delete(deleteTarget.id)
      toast.success(t('roles.deleted'))
      setDeleteTarget(null)
      fetchRoles()
    } catch (err: any) {
      if (!err?.handled) toast.error(t('roles.deleteFailed'))
    }
  }

  const renderRoleTable = (
    title: string,
    hint: string,
    list: RoleListItem[],
    showActions: boolean
  ) => (
    <section className='min-w-0'>
      <div className='flex items-start justify-between gap-4'>
        <div className='min-w-0 flex-1'>
          <h3 className='text-[15px] font-semibold tracking-[-0.01em] text-foreground'>{title}</h3>
          <p className='mt-0.5 text-xs text-muted-foreground'>{hint}</p>
        </div>
      </div>
      <div className='pt-3'>
        <div className='overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--cast-card)]'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className='w-[140px]'>{t('roles.colName')}</TableHead>
              <TableHead className='w-[120px]'>{t('roles.colCode')}</TableHead>
              <TableHead className='min-w-[200px]'>{t('roles.colDesc')}</TableHead>
              {showActions && (canUpdateRole || canDeleteRole) && (
                <TableHead className='w-[100px] text-right'>
                  {t('roles.colActions')}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && list.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={showActions && (canUpdateRole || canDeleteRole) ? 4 : 3}
                  className='py-10 text-center text-muted-foreground'
                >
                  {t('roles.loading')}
                </TableCell>
              </TableRow>
            ) : list.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={showActions && (canUpdateRole || canDeleteRole) ? 4 : 3}
                  className='py-8 text-center text-muted-foreground'
                >
                  {t('roles.empty')}
                </TableCell>
              </TableRow>
            ) : (
              list.map((role) => (
                <TableRow key={role.id}>
                  <TableCell>
                    <span className='font-medium'>{role.roleName}</span>
                  </TableCell>
                  <TableCell className='text-muted-foreground text-sm'>
                    {role.roleCode}
                  </TableCell>
                  <TableCell className='text-xs text-muted-foreground'>
                    {role.description || '—'}
                  </TableCell>
                  {showActions && (canUpdateRole || canDeleteRole) && (
                    <TableCell className='text-right'>
                      <TooltipProvider>
                        <div className='flex justify-end gap-1'>
                          {canUpdateRole && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant='ghost'
                                  size='icon'
                                  className='size-8 text-muted-foreground hover:bg-accent hover:text-foreground'
                                  onClick={() => handleEdit(role)}
                                  aria-label={t('roles.editRole')}
                                >
                                  <Pencil className='size-3.5' />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t('roles.editRole')}
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {canDeleteRole && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant='ghost'
                                  size='icon'
                                  className='size-8 text-muted-foreground hover:bg-danger-soft hover:text-danger-text'
                                  onClick={() => setDeleteTarget(role)}
                                  aria-label={t('roles.deleteRole')}
                                >
                                  <Trash2 className='size-3.5' />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t('roles.deleteRole')}
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </TooltipProvider>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      </div>
    </section>
  )

  return (
    <div className='flex h-full flex-col'>
      <div>
        <div className='flex w-full flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-3'>
          <div className='min-w-0'>
            <SettingsPageTitle>{t('roles.pageTitle')}</SettingsPageTitle>
            <SettingsPageDescription>
              {t('roles.pageDescription')}
            </SettingsPageDescription>
          </div>
          <div className='flex items-center gap-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-compact'
              onClick={() => void fetchData()}
              disabled={loading}
            >
              <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              <span>{tc('refresh')}</span>
            </Button>
            {canCreateRole && (
              <Button size='sm' className='h-8' onClick={handleCreate}>
                <Plus className='size-3.5' />
                {t('roles.createRole')}
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className='flex-1 overflow-auto'>
        <div className='flex w-full flex-col gap-6 px-6 pt-2 pb-6'>
          {renderRoleTable(
            t('roles.presetTitle'),
            t('roles.presetHint'),
            presetRoles,
            false
          )}

          {renderRoleTable(
            t('roles.customTitle'),
            t('roles.customHint'),
            customRoles,
            true
          )}
        </div>
      </div>

        <RoleDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          role={editingRole}
          permissionDefs={permissionDefs}
          onSuccess={fetchRoles}
        />

        <AlertDialog
          open={!!deleteTarget}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('roles.confirmDeleteTitle')}</AlertDialogTitle>
              <AlertDialogDescription>
                {t('roles.confirmDeleteDesc', {
                  name: deleteTarget?.roleName ?? '',
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('roles.cancel')}</AlertDialogCancel>
              <AlertDialogAction
                className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
                onClick={handleDelete}
              >
                {t('roles.confirmDeleteAction')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
    </div>
  )
}
