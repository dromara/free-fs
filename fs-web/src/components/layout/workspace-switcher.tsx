import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
  Check,
  ChevronsUpDown,
  Plus,
  Settings,
  UserPlus,
} from 'lucide-react'
import { toast } from 'sonner'
import { useWorkspaceStore } from '@/store/workspace'
import { useAuth } from '@/contexts/auth-context'
import { useSettingsModal } from '@/contexts/settings-modal-context'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from '@/components/ui/sidebar'

function getWorkspaceInitial(name?: string) {
  if (!name) return 'F'
  return name.trim().charAt(0).toUpperCase()
}

export function WorkspaceSwitcher() {
  const { t } = useTranslation('layout')
  const navigate = useNavigate()
  const { isMobile, state } = useSidebar()
  const { activateWorkspace } = useAuth()
  const { openSettings } = useSettingsModal()
  const workspaces = useWorkspaceStore((s) => s.workspaces)
  const currentWorkspaceId = useWorkspaceStore((s) => s.currentWorkspaceId)
  const [switching, setSwitching] = useState(false)

  const currentWorkspace = workspaces.find((w) => w.id === currentWorkspaceId)

  const handleSwitch = useCallback(
    async (workspaceId: string) => {
      if (workspaceId === currentWorkspaceId || switching) return
      const target = workspaces.find((w) => w.id === workspaceId)
      if (!target) return

      setSwitching(true)
      try {
        await activateWorkspace(workspaceId)
        navigate(`/w/${target.slug}/`)
        toast.success(t('workspaceSwitcher.switchToast', { name: target.name }))
      } catch (err: any) {
        if (!err?.handled) toast.error(t('workspaceSwitcher.switchFailed'))
      } finally {
        setSwitching(false)
      }
    },
    [currentWorkspaceId, switching, workspaces, navigate, activateWorkspace, t]
  )

  const displayName =
    currentWorkspace?.name ?? t('workspaceSwitcher.selectWorkspace')

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size='lg'
              className='h-11 gap-2.5 rounded-[10px] px-2 hover:bg-foreground/[0.04] data-[state=open]:bg-foreground/[0.045] group-data-[collapsible=icon]:h-10! group-data-[collapsible=icon]:w-10! group-data-[collapsible=icon]:justify-center! group-data-[collapsible=icon]:p-0!'
            >
              <Logo
                className='size-7 shrink-0 text-foreground'
                glyphColor='var(--background)'
              />
              {state === 'expanded' && (
                <>
                  <div className='grid flex-1 text-left leading-tight'>
                    <span className='truncate text-[13.5px] font-semibold tracking-[-0.01em] text-foreground'>
                      {displayName}
                    </span>
                    <span className='truncate text-[11px] font-normal text-muted-foreground/85'>
                      {currentWorkspace
                        ? t('workspaceSwitcher.memberCount', {
                            count: currentWorkspace.memberCount,
                          })
                        : 'Free FS'}
                    </span>
                  </div>
                  <ChevronsUpDown
                    strokeWidth={1.75}
                    className='ml-auto size-3.5 shrink-0 text-muted-foreground/70'
                  />
                </>
              )}
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className='w-72 p-1.5'
            side={isMobile ? 'bottom' : 'right'}
            align='start'
            sideOffset={8}
          >
            {currentWorkspace && (
              <>
                <div className='px-2 py-2'>
                  <div className='flex items-center gap-2.5'>
                    <div className='flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-foreground text-sm font-semibold text-background'>
                      {getWorkspaceInitial(currentWorkspace.name)}
                    </div>
                    <div className='min-w-0 flex-1'>
                      <div className='truncate text-sm font-semibold text-foreground'>
                        {currentWorkspace.name}
                      </div>
                      <div className='text-xs text-muted-foreground'>
                        {t('workspaceSwitcher.memberCount', {
                          count: currentWorkspace.memberCount,
                        })}
                      </div>
                    </div>
                  </div>
                  <div className='mt-3 flex gap-1.5'>
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate(`/w/${currentWorkspace.slug}/workspace-settings`)
                      }}
                      className='h-7.5 flex-1 gap-1.5 text-xs'
                    >
                      <Settings strokeWidth={1.75} className='size-3.5' />
                      <span>{t('workspaceSwitcher.settings')}</span>
                    </Button>
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate(`/w/${currentWorkspace.slug}/members`)
                      }}
                      className='h-7.5 flex-1 gap-1.5 text-xs'
                    >
                      <UserPlus strokeWidth={1.75} className='size-3.5' />
                      <span>{t('workspaceSwitcher.inviteMembers')}</span>
                    </Button>
                  </div>
                </div>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuLabel className='px-2 py-1 text-[11px] font-medium text-muted-foreground/80'>
              {t('workspaceSwitcher.sectionTitle')}
            </DropdownMenuLabel>
            <div className='space-y-0.5'>
              {workspaces.map((ws) => {
                const isCurrent = ws.id === currentWorkspaceId
                return (
                  <DropdownMenuItem
                    key={ws.id}
                    onClick={() => handleSwitch(ws.id)}
                    className='cursor-pointer gap-2.5 rounded-[7px] px-2 py-1.5'
                    disabled={switching}
                  >
                    <div
                      className={
                        isCurrent
                          ? 'flex size-6 shrink-0 items-center justify-center rounded-[6px] bg-brand-soft text-xs font-semibold text-brand-text'
                          : 'flex size-6 shrink-0 items-center justify-center rounded-[6px] bg-muted text-xs font-medium text-muted-foreground'
                      }
                    >
                      {getWorkspaceInitial(ws.name)}
                    </div>
                    <div className='flex min-w-0 flex-1 flex-col'>
                      <span className='truncate text-compact font-medium text-foreground'>
                        {ws.name}
                      </span>
                      <span className='truncate text-[11px] text-muted-foreground'>
                        {t('workspaceSwitcher.memberCount', {
                          count: ws.memberCount,
                        })}
                        {ws.roleName ? ` · ${ws.roleName}` : ''}
                      </span>
                    </div>
                    {isCurrent && (
                      <Check
                        strokeWidth={2}
                        className='ml-auto size-3.5 shrink-0 text-brand'
                      />
                    )}
                  </DropdownMenuItem>
                )
              })}
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className='cursor-pointer gap-2.5 rounded-[7px] px-2 py-1.5 text-muted-foreground focus:text-foreground'
              onClick={() => navigate('/workspace/new')}
            >
              <div className='flex size-6 items-center justify-center rounded-[6px] border border-dashed border-border'>
                <Plus strokeWidth={1.75} className='size-3.5' />
              </div>
              <span className='text-compact font-medium'>
                {t('workspaceSwitcher.createWorkspace')}
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
