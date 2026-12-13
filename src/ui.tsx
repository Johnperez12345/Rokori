import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Pressable } from "./Tap";
import { colors } from "./theme";

export function Button(p: { title: string; onPress: () => void; variant?: "primary" | "secondary"; loading?: boolean; disabled?: boolean }) {
  const primary = (p.variant ?? "primary") === "primary";
  return (
    <Pressable
      onPress={p.onPress}
      disabled={p.disabled || p.loading}
      style={[s.btn, { backgroundColor: primary ? colors.green : colors.card, opacity: p.disabled ? 0.5 : 1 }]}
    >
      {p.loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>{p.title}</Text>}
    </Pressable>
  );
}

export function Field(p: { label: string; value: string; onChangeText: (t: string) => void; secure?: boolean; hint?: { ok: boolean; text: string } | null }) {
  const [hidden, setHidden] = useState(!!p.secure);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{p.label}</Text>
      <View style={s.inputWrap}>
        <TextInput
          value={p.value}
          onChangeText={p.onChangeText}
          secureTextEntry={hidden}
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor={colors.muted}
          style={s.input}
        />
        {p.secure ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10}>
            <Ionicons name={hidden ? "eye-off-outline" : "eye-outline"} size={22} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {p.hint ? <Text style={{ color: p.hint.ok ? colors.green : colors.red, marginTop: 6, fontSize: 13 }}>{p.hint.text}</Text> : null}
    </View>
  );
}

export function Select(p: { label: string; value: string; options: { label: string; value: string }[]; onChange: (v: string) => void; flex?: number }) {
  const [open, setOpen] = useState(false);
  const current = p.options.find((o) => o.value === p.value)?.label;
  return (
    <View style={{ flex: p.flex ?? 1 }}>
      <Pressable onPress={() => setOpen(true)} style={s.inputWrap}>
        <Text style={{ color: current ? colors.text : colors.muted, fontSize: 16, flex: 1 }} numberOfLines={1}>
          {current ?? p.label}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable noAnim style={s.backdrop} onPress={() => setOpen(false)}>
          <View style={s.sheet}>
            <ScrollView>
              {p.options.map((o) => (
                <Pressable
                  key={o.value}
                  onPress={() => {
                    p.onChange(o.value);
                    setOpen(false);
                  }}
                  style={s.option}
                >
                  <Text style={{ color: o.value === p.value ? colors.green : colors.text, fontSize: 16 }}>{o.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

export const ErrorText = ({ children }: { children?: string | null }) =>
  children ? <Text style={{ color: colors.red, marginBottom: 12, fontSize: 14 }}>{children}</Text> : null;

const s = StyleSheet.create({
  btn: { height: 52, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 6 },
  btnText: { color: "#fff", fontSize: 17, fontWeight: "700" },
  label: { color: colors.muted, fontSize: 13, marginBottom: 6, fontWeight: "600" },
  inputWrap: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: 12, paddingHorizontal: 14, height: 52 },
  input: { flex: 1, color: colors.text, fontSize: 16, height: 52 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 32 },
  sheet: { backgroundColor: colors.card, borderRadius: 16, maxHeight: "60%" },
  option: { paddingVertical: 14, paddingHorizontal: 20 },
});
