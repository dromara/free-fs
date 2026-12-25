import React, { Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { Logo } from '@/components/logo'
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler'
import { LoginWorkspacePreview } from './components/LoginWorkspacePreview'
import LoginFormContent from './components/LoginFormContent'
import RegisterFormContent from './components/RegisterFormContent'
import ForgotPasswordContent from './components/ForgotPasswordContent'
import { LoginLanguageSwitcher } from './components/LoginLanguageSwitcher'

const LoginPage: React.FC = () => {
  const { t } = useTranslation('login')
  const [searchParams, setSearchParams] = useSearchParams()
  const type = searchParams.get('type') || 'login'

  const handleSwitchForm = (form: 'login' | 'register' | 'forgotPassword') => {
    const nextType = form === 'forgotPassword' ? 'forgot-password' : form
    setSearchParams({ type: nextType })
  }

  const inviteToken = searchParams.get('token') || undefined

  const renderContent = () => {
    switch (type) {
      case 'register':
        return (
          <RegisterFormContent
            onSwitchForm={handleSwitchForm}
            inviteToken={inviteToken}
          />
        )
      case 'forgot-password':
        return <ForgotPasswordContent onSwitchForm={handleSwitchForm} />
      default:
        return <LoginFormContent onSwitchForm={handleSwitchForm} />
    }
  }

  return (
    <div className='grid min-h-svh w-full bg-background lg:grid-cols-[minmax(440px,44%)_1fr]'>
      {/* 左侧认证区：全视口高度，顶栏品牌 + 光学居中表单 + 底部版权 */}
      <div className='flex min-h-svh flex-col justify-between px-6 py-6 sm:px-10 lg:px-12'>
        {/* 顶部品牌与工具栏 */}
        <header className='flex items-center justify-between'>
          <div className='flex items-center gap-2.5'>
            <Logo className='size-7 shrink-0 text-brand' />
            <span className='text-base font-semibold tracking-[-0.01em] text-foreground'>
              Free FS
            </span>
          </div>
          <div className='flex items-center gap-3'>
            <LoginLanguageSwitcher />
            <AnimatedThemeToggler className='inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground' />
          </div>
        </header>

        {/* 中部表单（光学略偏上居中） */}
        <main className='mx-auto my-auto w-full max-w-[360px] py-10'>
          <Suspense
            fallback={
              <div className='flex h-60 items-center justify-center'>
                <div className='size-5 animate-spin rounded-full border-2 border-brand border-t-transparent' />
              </div>
            }
          >
            {renderContent()}
          </Suspense>
        </main>

        {/* 底部信息 */}
        <footer className='flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground'>
          <p>
            {t('footerCopyright')}{' '}
            <a
              href='https://gitee.com/xddcode'
              target='_blank'
              rel='noreferrer'
              className='transition-colors hover:text-foreground'
            >
              @xddcode
            </a>
          </p>
          <div className='flex items-center gap-4'>
            <a
              href='https://github.com/dromara/free-fs'
              target='_blank'
              rel='noreferrer'
              className='transition-colors hover:text-foreground'
            >
              GitHub
            </a>
            <a
              href='https://gitee.com/dromara/free-fs'
              target='_blank'
              rel='noreferrer'
              className='transition-colors hover:text-foreground'
            >
              Gitee
            </a>
          </div>
        </footer>
      </div>

      {/* 右侧全屏门户展示区 */}
      <div className='hidden border-l border-border lg:block'>
        <LoginWorkspacePreview />
      </div>
    </div>
  )
}

export default LoginPage
