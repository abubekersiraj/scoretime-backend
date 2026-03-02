async function throttleQueue(items, asyncFn, delayMs = 7000) {
  const results = [];
  for (let i = 0; i < items.length; i++) {
    const result = await asyncFn(items[i]);
    results.push(result);
    if (i < items.length - 1) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  return results;
}

module.exports = throttleQueue;
