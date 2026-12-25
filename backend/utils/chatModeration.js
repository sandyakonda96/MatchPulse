const blockedWords = [
  "abuseword1",
  "abuseword2",
  "badword1"
];

const checkChatMessage = (message) => {
  const text = String(message || "").trim();

  if (!text) {
    return {
      allowed: false,
      reason: "Message cannot be empty."
    };
  }

  if (text.length > 500) {
    return {
      allowed: false,
      reason: "Message cannot exceed 500 characters."
    };
  }

  const normalizedText = text.toLowerCase();

  // Block repeated characters
  if (/(.)\1{9,}/.test(normalizedText)) {
    return {
      allowed: false,
      reason: "Please avoid repeated characters."
    };
  }

  // Block repeated spam messages
  const words = normalizedText.split(/\s+/);

  if (words.length > 10 && new Set(words).size <= 2) {
    return {
      allowed: false,
      reason: "Spam messages are not allowed."
    };
  }

  // Block inappropriate words
  const containsBlockedWord = blockedWords.some((word) => {
    return normalizedText.includes(word);
  });

  if (containsBlockedWord) {
    return {
      allowed: false,
      reason: "Please use respectful language in Fan Chat."
    };
  }

  return {
    allowed: true,
    reason: ""
  };
};

module.exports = {
  checkChatMessage
};