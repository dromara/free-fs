import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import ForgotPasswordContent from './ForgotPasswordContent'
import LoginFormContent from './LoginFormContent'
import RegisterFormContent from './RegisterFormContent'

type FormType = 'login' | 'register' | 'forgotPassword'

export default function LoginForm() {
  const { t } = useTranslation('login')
  const [currentForm, setCurrentForm] = useState<FormType>('login')

  const formTitles: Record<FormType, string> = {
    login: t('formTitleLogin'),
    register: t('formTitleRegister'),
    forgotPassword: t('formTitleForgotPassword'),
  }

  return (
    <div className='login-form-wrapper'>
      <div className='text-2xl leading-8 font-semibold tracking-[-0.02em] text-foreground'>
        {formTitles[currentForm]}
      </div>
      <div className='mt-2 mb-1'>
        <div className='text-sm leading-[22px] text-muted-foreground'>
          {t('tagline')}
        </div>
        <div className='mt-0.5 text-compact leading-5 text-muted-foreground'>
          {t('taglineSub')}
        </div>
      </div>

      {currentForm === 'login' && (
        <LoginFormContent onSwitchForm={setCurrentForm} />
      )}
      {currentForm === 'register' && (
        <RegisterFormContent onSwitchForm={setCurrentForm} />
      )}
      {currentForm === 'forgotPassword' && (
        <ForgotPasswordContent onSwitchForm={setCurrentForm} />
      )}
    </div>
  )
}
