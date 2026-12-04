import type { ReactNode } from "react"
import { KeyboardAvoidingView, Modal, Pressable, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { colors } from "@/theme"

/** A panel that slides up from the bottom, like the puzzle details. */
export function Sheet({
  open,
  onClose,
  children,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={{ position: "absolute", inset: 0, backgroundColor: "rgba(10,13,20,0.72)" }}
        />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: colors.panel,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            padding: 20,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 20),
            gap: 14,
            maxHeight: "85%",
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 40,
              height: 5,
              borderRadius: 3,
              backgroundColor: colors.lineStrong,
            }}
          />
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
