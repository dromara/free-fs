import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Check,
  ChevronsUpDown,
  LogOut,
  Palette,
  Plus,
  Settings,
  UserPlus,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/auth-context'
import { usePermission } from '@/hooks/use-permission'
import { useWorkspaceStore } from '@/store/workspace'
import { useTheme } from '@/components/theme-provider'
import { getAvatarFallback } from '@/utils/avatar'
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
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
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface NavUserProps {
  user: {
    name: string
    email: string
    avatar: string
  }
}

function getWorkspaceInitial(name?: string) {
  if (!name) return 'W'
  return name.trim().charAt(0).toUpperCase()
}

export function NavUser({ user }: NavUserProps) {
  const { t } = useTranslation('layout')
  const navigate = useNavigate()
  const { logout, activateWorkspace } = useAuth()
  const { hasPermission } = usePermission()
  const { isMobile, state } = useSidebar()
  const { theme } = useTheme()
  const workspaces = useWorkspaceStore((s) => s.workspaces)
  const currentWorkspaceId = useWorkspaceStore((s) => s.currentWorkspaceId)
  const [switching, setSwitching] = useState(false)

  const currentWorkspace = workspaces.find((w) => w.id === currentWorkspaceId)

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  const themeLabel = isDark ? t('header.lightMode') : t('header.darkMode')

  const handleSwitchWorkspace = useCallback(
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

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const avatarFallback = getAvatarFallback(user.name)
  const workspaceSubtitle =
    currentWorkspace?.name ?? user.email

  return (
    <SidebarMenu>
      <SidebarMenuItem className='flex items-center gap-1 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1.5'>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size='lg'
              className='h-11 flex-1 gap-2.5 rounded-[10px] px-2 hover:bg-foreground/[0.04] data-[state=open]:bg-foreground/[0.045] group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:justify-center! group-data-[collapsible=icon]:p-0!'
            >
              <Avatar className='size-7.5 shrink-0 rounded-full border border-border/80'>
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback className='rounded-full bg-brand-soft text-xs font-semibold text-brand-text'>
                  {avatarFallback}
                </AvatarFallback>
              </Avatar>
              {state === 'expanded' && (
                <>
                  <div className='grid min-w-0 flex-1 text-start leading-tight'>
                    <span className='truncate text-[13px] font-medium text-foreground'>
                      {user.name}
                    </span>
                    <span className='truncate text-[11px] font-normal text-muted-foreground/85'>
                      {workspaceSubtitle}
                    </span>
                  </div>
                  <ChevronsUpDown
                    strokeWidth={1.75}
                    className='ms-auto size-3.5 shrink-0 text-muted-foreground/65'
                  />
                </>
              )}
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className='w-72 p-1.5'
            side={isMobile ? 'bottom' : 'right'}
            align='end'
            sideOffset={8}
          >
            {/* Account Header */}
            <DropdownMenuLabel className='p-0 font-normal'>
              <div className='flex items-center gap-2.5 px-2 py-2 text-start'>
                <Avatar className='size-8.5 shrink-0 rounded-full border border-border/80'>
                  <AvatarImage src={user.avatar} alt={user.name} />
                  <AvatarFallback className='rounded-full bg-brand-soft text-xs font-semibold text-brand-text'>
                    {avatarFallback}
                  </AvatarFallback>
                </Avatar>
                <div className='grid min-w-0 flex-1 text-start leading-tight'>
                  <span className='truncate text-compact font-semibold text-foreground'>
                    {user.name}
                  </span>
                  <span className='truncate text-[11px] text-muted-foreground'>
                    {user.email}
                  </span>
                </div>
              </div>
            </DropdownMenuLabel>

            {/* Unified Workspace Switcher */}
            {workspaces.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className='px-2 py-1 text-[11px] font-medium text-muted-foreground/80'>
                  {t('workspaceSwitcher.sectionTitle')}
                </DropdownMenuLabel>
                <div className='max-h-48 space-y-0.5 overflow-y-auto'>
                  {workspaces.map((ws) => {
                    const isCurrent = ws.id === currentWorkspaceId
                    return (
                      <DropdownMenuItem
                        key={ws.id}
                        onClick={() => handleSwitchWorkspace(ws.id)}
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
                {currentWorkspace && hasPermission('member:manage') && (
                  <div className='mt-1.5 flex gap-1.5 px-1.5 pb-1'>
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate(`/w/${currentWorkspace.slug}/workspace-settings`)
                      }}
                      className='h-7 flex-1 gap-1.5 text-xs'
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
                      className='h-7 flex-1 gap-1.5 text-xs'
                    >
                      <UserPlus strokeWidth={1.75} className='size-3.5' />
                      <span>{t('workspaceSwitcher.inviteMembers')}</span>
                    </Button>
                  </div>
                )}
                <DropdownMenuItem
                  className='mt-0.5 cursor-pointer gap-2.5 rounded-[7px] px-2 py-1.5 text-muted-foreground focus:text-foreground'
                  onClick={() => navigate('/workspace/new')}
                >
                  <div className='flex size-6 items-center justify-center rounded-[6px] border border-dashed border-border'>
                    <Plus strokeWidth={1.75} className='size-3.5' />
                  </div>
                  <span className='text-compact font-medium'>
                    {t('workspaceSwitcher.createWorkspace')}
                  </span>
                </DropdownMenuItem>
              </>
            )}

            {/* Account & Preferences */}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                if (currentWorkspace) {
                  navigate(`/w/${currentWorkspace.slug}/account`)
                }
              }}
              className='cursor-pointer gap-2 rounded-[7px] px-2 py-1.5'
            >
              <Settings strokeWidth={1.75} className='size-3.5' />
              <span>{t('navUser.accountSettings')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                if (currentWorkspace) {
                  navigate(`/w/${currentWorkspace.slug}/account?tab=appearance`)
                }
              }}
              className='cursor-pointer gap-2 rounded-[7px] px-2 py-1.5'
            >
              <Palette strokeWidth={1.75} className='size-3.5' />
              <span>{t('breadcrumb.appearance')}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleLogout}
              className='cursor-pointer gap-2 rounded-[7px] px-2 py-1.5 text-danger-text focus:bg-danger-soft focus:text-danger-text'
            >
              <LogOut strokeWidth={1.75} className='size-3.5' />
              <span>{t('navUser.logout')}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Compact Theme Toggle right beside the unified user/workspace hub */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <AnimatedThemeToggler
                  className='inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] text-muted-foreground transition-colors hover:bg-foreground/[0.045] hover:text-foreground'
                  aria-label={themeLabel}
                />
              </div>
            </TooltipTrigger>
            <TooltipContent side={state === 'collapsed' ? 'right' : 'top'}>
              <p>{themeLabel}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
