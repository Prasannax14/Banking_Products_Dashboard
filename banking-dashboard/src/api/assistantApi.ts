export interface AssistantResponse {
  reply: string;
  isFallback: boolean;
  remainingQueries?: number;
}

export async function askAssistant(message: string): Promise<AssistantResponse> {
  const res = await fetch("/api/assistant", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message }),
  });

  if (!res.ok) {
    const errorData = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      errorData.error || `Error ${res.status}: Failed to get assistant response`
    );
  }

  return (await res.json()) as AssistantResponse;
}

