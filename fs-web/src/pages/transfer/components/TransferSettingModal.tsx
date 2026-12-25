import { useTranslation } from 'react-i18next'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { TransferForm } from '@/pages/settings/transfer/transfer-form'

interface TransferSettingModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function TransferSettingModal({
  open,
  onOpenChange,
}: TransferSettingModalProps) {
  const { t } = useTranslation('settings')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{t('transfer.pageTitle')}</DialogTitle>
          <DialogDescription className='text-xs'>
            {t('transfer.pageDescription')}
          </DialogDescription>
        </DialogHeader>
        <div className='pt-2'>
          <TransferForm />
        </div>
      </DialogContent>
    </Dialog>
  )
}
