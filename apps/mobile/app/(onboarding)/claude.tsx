import { ConnectClaudeWizard } from "@/src/components/ConnectClaudeWizard";
import { Screen } from "@/src/ui";

export default function ClaudeConnectScreen() {
  return (
    <Screen edges={["top", "bottom"]}>
      <ConnectClaudeWizard />
    </Screen>
  );
}
