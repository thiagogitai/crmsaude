

async function test() {
  try {
    const res = await fetch('http://localhost:3001/cotacao', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tabela_id: 1,
        vidas: { "1": 2, "2": 1 }
      })
    });
    const text = await res.text();
    console.log("STATUS:", res.status);
    console.log("RESPONSE:", text);
  } catch (err) {
    console.error("ERRO:", err);
  }
}

test();
