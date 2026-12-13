import React from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { resolveReceiptUri } from '@/services/receiptStorage';

interface ReceiptViewerModalProps {
  visible: boolean;
  receiptUri: string | null;
  onClose: () => void;
}

export function ReceiptViewerModal({ visible, receiptUri, onClose }: ReceiptViewerModalProps) {
  const fullUri = resolveReceiptUri(receiptUri);
  if (!fullUri) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.topBar}>
          <Text style={styles.title}>Ảnh hóa đơn</Text>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={12}>
            <X size={22} color="#FFFFFF" />
          </Pressable>
        </View>

        <ScrollView
          style={styles.zoomArea}
          contentContainerStyle={styles.zoomContent}
          maximumZoomScale={4}
          minimumZoomScale={1}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          centerContent
        >
          <Image source={{ uri: fullUri }} style={styles.fullImage} resizeMode="contain" />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' },
  topBar: {
    paddingTop: 56,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  closeBtn: { padding: 8, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999 },
  zoomArea: { flex: 1 },
  zoomContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  fullImage: { width: '100%', height: '82%' },
});
