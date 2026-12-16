'use client';

import { useState } from 'react';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { CertSheet } from './CertSheet';

/** 資格がないときの案内。設定へ移らず、その場で「資格を追加」の画面を開く */
export function AddCertButton({
  label = '資格を登録しよう',
  className = '',
  variant = 'primary',
}: {
  label?: string;
  className?: string;
  variant?: 'primary' | 'secondary';
}) {
  const [key, setKey] = useState(0);
  const [open, setOpen] = useState(false);
  const toast = useToast();
  return (
    <>
      <Button
        variant={variant}
        className={className}
        onClick={() => {
          setKey((k) => k + 1);
          setOpen(true);
        }}
      >
        ＋ {label}
      </Button>
      {key > 0 && (
        <CertSheet
          key={key}
          cert={null}
          open={open}
          onClose={() => setOpen(false)}
          onDone={(m) => {
            setOpen(false);
            toast.show(m);
          }}
        />
      )}
      {toast.node}
    </>
  );
}
