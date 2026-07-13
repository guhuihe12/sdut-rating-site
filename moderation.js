window.SDUT_MODERATION = {
  bannedWords: [
    "傻逼",
    "傻b",
    "sb",
    "去死",
    "死全家",
    "操你",
    "草你",
    "滚",
    "色情",
    "赌博",
    "诈骗",
    "代考",
    "代写",
    "刷单",
    "加微信",
    "联系方式"
  ],

  findSensitiveWord(text) {
    const normalized = String(text || "").toLowerCase().replace(/\s+/g, "");
    return this.bannedWords.find((word) => normalized.includes(word.toLowerCase()));
  },

  validateReview(text) {
    const word = this.findSensitiveWord(text);
    return {
      ok: !word,
      word
    };
  }
};
