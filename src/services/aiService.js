
const API_URL = "http://localhost:8000";

export async function simulateTransaction(transaction) {
  const response = await fetch(
    `${API_URL}/transactions/simulate`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(transaction),
    }
  );

  if (!response.ok) {
    let message = "AI prediction failed";

    try {
      const error = await response.json();
      message = error.detail || message;
    } catch {
      message = `Request failed with status ${response.status}`;
    }

    throw new Error(message);
  }

  return response.json();
}
