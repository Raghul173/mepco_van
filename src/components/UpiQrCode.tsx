import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'qrcode';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';
import { radius, spacing } from '../theme/theme';

export function buildUpiPaymentUri({
  upiId,
  payeeName,
  amount,
  note,
}: {
  upiId: string;
  payeeName: string;
  amount?: number;
  note?: string;
}): string {
  const params: string[] = [
    `pa=${encodeURIComponent(upiId.trim())}`,
    `pn=${encodeURIComponent(payeeName.trim() || 'Van Owner')}`,
    'cu=INR',
  ];
  if (amount && amount > 0) {
    params.push(`am=${amount.toFixed(2)}`);
  }
  if (note && note.trim()) {
    params.push(`tn=${encodeURIComponent(note.trim())}`);
  }
  return `upi://pay?${params.join('&')}`;
}

export function UpiQrCode({
  upiId,
  payeeName,
  amount,
  note,
  size = 190,
}: {
  upiId: string;
  payeeName: string;
  amount?: number;
  note?: string;
  size?: number;
}) {
  const { colors } = useTheme();

  const uri = useMemo(
    () => buildUpiPaymentUri({ upiId, payeeName, amount, note }),
    [upiId, payeeName, amount, note]
  );

  const qrSvg = useMemo(() => {
    const cleanUpi = upiId.trim();
    if (!cleanUpi) return null;
    const qr = QRCode.create(uri, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const quietZone = 2;
    const total = count + quietZone * 2;
    const parts: string[] = [];

    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (qr.modules.get(r, c)) {
          parts.push(`M${c + quietZone},${r + quietZone}h1v1h-1z`);
        }
      }
    }

    return {
      viewBox: `0 0 ${total} ${total}`,
      total,
      path: parts.join(''),
    };
  }, [upiId, uri]);

  if (!qrSvg) {
    return (
      <View
        style={[
          styles.emptyBox,
          { borderColor: colors.border, backgroundColor: colors.cardAlt },
        ]}
      >
        <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
          Owner UPI ID not configured yet. Please contact the van owner.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, { borderColor: colors.border }]}>
      <Svg width={size} height={size} viewBox={qrSvg.viewBox}>
        <Rect x={0} y={0} width={qrSvg.total} height={qrSvg.total} fill="#FFFFFF" />
        <Path d={qrSvg.path} fill="#142B4A" />
      </Svg>
      <Text style={styles.caption}>Scan with GPay / PhonePe / Paytm</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  caption: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: '700',
    color: '#172033',
  },
  emptyBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
});
