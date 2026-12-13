import React, { useState } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "../../src/theme";
import { Button, Field } from "../../src/ui";

export default function Recover() {
  const [username, setUsername] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 24 }}>
        <Text style={{ color: "#fff", fontSize: 30, fontWeight: "800", marginBottom: 12 }}>Account recovery</Text>
        <Text style={{ color: colors.muted, fontSize: 15, marginBottom: 20 }}>
          Accounts here have no email, so passwords can't be reset by mail yet. Enter your username and we'll note your request.
        </Text>
        <Field label="Username" value={username} onChangeText={setUsername} />
        <Button title="Submit" onPress={() => setSent(true)} disabled={!username} />
        {sent ? <Text style={{ color: colors.green, marginTop: 16 }}>Request received. Contact support to finish recovering this account.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
