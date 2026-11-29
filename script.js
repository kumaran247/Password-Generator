document.addEventListener("DOMContentLoaded", () => {
  initNavigation();
  initPasswordGenerator();
  initPasswordStrengthChecker();
});

/**
 * Sets up mobile menu toggling and closes the menu after selecting a link.
 */
function initNavigation() {
  const navToggle = document.getElementById("nav-toggle");
  const primaryNav = document.getElementById("primary-nav");

  if (!navToggle || !primaryNav) {
    return;
  }

  const navLinks = primaryNav.querySelectorAll(".nav-link");

  function setMenuOpen(isOpen) {
    primaryNav.classList.toggle("is-open", isOpen);
    navToggle.setAttribute("aria-expanded", String(isOpen));
  }

  navToggle.addEventListener("click", () => {
    const isCurrentlyOpen = navToggle.getAttribute("aria-expanded") === "true";
    setMenuOpen(!isCurrentlyOpen);
  });

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      setMenuOpen(false);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && primaryNav.classList.contains("is-open")) {
      setMenuOpen(false);
      navToggle.focus();
    }
  });
}

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 25;

const CHAR_SETS = {
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  numbers: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.<>?/",
};

const SIMILAR_CHARS = new Set(["O", "0", "I", "l", "1"]);
const AMBIGUOUS_CHARS = new Set([
  "{", "}", "[", "]", "(", ")", "/", "\\", "'", "\"", "~", ",", ";", ":", ".", "<", ">",
]);

/**
 * Returns a cryptographically secure random integer in [0, max) using rejection sampling
 * to eliminate modulo bias.
 * @param {number} max - Exclusive upper bound (positive integer).
 * @returns {number}
 */
function getSecureRandomInt(max) {
  if (!Number.isInteger(max) || max <= 0 || max > 0x100000000) {
    throw new Error("Invalid random selection range.");
  }
  if (max === 1) {
    return 0;
  }

  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== "function") {
    throw new Error("Secure random number generation is unavailable in this browser.");
  }

  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  let randomValue = 0;

  do {
    cryptoObj.getRandomValues(buffer);
    randomValue = buffer[0];
  } while (randomValue >= limit);

  return randomValue % max;
}

/**
 * Performs an in-place Fisher-Yates shuffle using cryptographically secure randomness.
 * @param {string[]} items
 * @returns {string[]}
 */
function secureShuffle(items) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const swapIndex = getSecureRandomInt(i + 1);
    const temp = result[i];
    result[i] = result[swapIndex];
    result[swapIndex] = temp;
  }
  return result;
}

/**
 * Builds filtered character arrays for each enabled category.
 * @param {object} options
 * @returns {{ activeCategories: Array<{ name: string, chars: string[] }>, error?: string }}
 */
function buildCategorySets(options) {
  const selectedKeys = [];
  if (options.includeUppercase) selectedKeys.push("uppercase");
  if (options.includeLowercase) selectedKeys.push("lowercase");
  if (options.includeNumbers) selectedKeys.push("numbers");
  if (options.includeSymbols) selectedKeys.push("symbols");

  if (selectedKeys.length === 0) {
    return {
      activeCategories: [],
      error: "Please select at least one character category.",
    };
  }

  const activeCategories = [];
  for (const key of selectedKeys) {
    const filteredChars = CHAR_SETS[key].split("").filter((char) => {
      if (options.excludeSimilar && SIMILAR_CHARS.has(char)) {
        return false;
      }
      if (options.excludeAmbiguous && AMBIGUOUS_CHARS.has(char)) {
        return false;
      }
      return true;
    });

    if (filteredChars.length === 0) {
      return {
        activeCategories: [],
        error: `No characters remain in the ${key} category with your current exclusion settings.`,
      };
    }

    activeCategories.push({ name: key, chars: filteredChars });
  }

  return { activeCategories };
}

/**
 * Generates a password using Web Crypto API randomness and validates all constraints.
 * @param {object} options
 * @returns {{ password?: string, error?: string }}
 */
function generatePasswordFromOptions(options) {
  const length = Number(options.length);
  if (
    !Number.isInteger(length) ||
    length < MIN_PASSWORD_LENGTH ||
    length > MAX_PASSWORD_LENGTH
  ) {
    return {
      error: `Password length must be a whole number between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH}.`,
    };
  }

  const { activeCategories, error } = buildCategorySets(options);
  if (error) {
    return { error };
  }

  if (options.requireAllCategories && length < activeCategories.length) {
    return {
      error: "Password length must be at least equal to the number of selected categories.",
    };
  }

  const combinedSet = new Set();
  for (const category of activeCategories) {
    for (const char of category.chars) {
      combinedSet.add(char);
    }
  }
  const combinedPool = Array.from(combinedSet);

  if (options.avoidRepeated && length > combinedPool.length) {
    return {
      error: `Cannot avoid repeated characters: only ${combinedPool.length} unique characters are available for a length of ${length}.`,
    };
  }

  const availablePool = combinedPool.slice();
  const availableSet = new Set(availablePool);
  const chosenChars = [];

  if (options.requireAllCategories) {
    for (const category of activeCategories) {
      const candidates = options.avoidRepeated
        ? category.chars.filter((char) => availableSet.has(char))
        : category.chars;

      if (candidates.length === 0) {
        return {
          error: "Unable to satisfy all required categories without repeating characters.",
        };
      }

      const pickedChar = candidates[getSecureRandomInt(candidates.length)];
      chosenChars.push(pickedChar);

      if (options.avoidRepeated) {
        availableSet.delete(pickedChar);
        const poolIndex = availablePool.indexOf(pickedChar);
        if (poolIndex !== -1) {
          availablePool.splice(poolIndex, 1);
        }
      }
    }
  }

  while (chosenChars.length < length) {
    if (options.avoidRepeated) {
      const idx = getSecureRandomInt(availablePool.length);
      const pickedChar = availablePool[idx];
      chosenChars.push(pickedChar);
      availablePool.splice(idx, 1);
    } else {
      const idx = getSecureRandomInt(combinedPool.length);
      chosenChars.push(combinedPool[idx]);
    }
  }

  const shuffledChars = secureShuffle(chosenChars);
  const password = shuffledChars.join("");

  if (!validateGeneratedPassword(password, length, activeCategories, options)) {
    throw new Error("Generated password failed validation checks.");
  }

  return { password };
}

/**
 * Verifies the final generated password meets every requested constraint.
 * @param {string} password
 * @param {number} expectedLength
 * @param {Array<{ name: string, chars: string[] }>} activeCategories
 * @param {object} options
 * @returns {boolean}
 */
function validateGeneratedPassword(password, expectedLength, activeCategories, options) {
  if (typeof password !== "string" || password.length !== expectedLength) {
    return false;
  }

  const chars = password.split("");

  if (options.avoidRepeated && new Set(chars).size !== chars.length) {
    return false;
  }

  if (options.excludeSimilar && chars.some((char) => SIMILAR_CHARS.has(char))) {
    return false;
  }

  if (options.excludeAmbiguous && chars.some((char) => AMBIGUOUS_CHARS.has(char))) {
    return false;
  }

  if (options.requireAllCategories) {
    for (const category of activeCategories) {
      const allowedSet = new Set(category.chars);
      if (!chars.some((char) => allowedSet.has(char))) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Counts character categories present in a password string.
 * @param {string} password
 * @returns {{ length: number, uppercase: number, lowercase: number, numbers: number, symbols: number, categories: number }}
 */
function getPasswordDetails(password) {
  if (!password) {
    return {
      length: 0,
      uppercase: 0,
      lowercase: 0,
      numbers: 0,
      symbols: 0,
      categories: 0,
    };
  }

  let uppercase = 0;
  let lowercase = 0;
  let numbers = 0;
  let symbols = 0;

  for (const char of password) {
    if (CHAR_SETS.uppercase.includes(char)) {
      uppercase += 1;
    } else if (CHAR_SETS.lowercase.includes(char)) {
      lowercase += 1;
    } else if (CHAR_SETS.numbers.includes(char)) {
      numbers += 1;
    } else if (CHAR_SETS.symbols.includes(char)) {
      symbols += 1;
    }
  }

  const categories = [uppercase, lowercase, numbers, symbols].filter((count) => count > 0).length;

  return {
    length: password.length,
    uppercase,
    lowercase,
    numbers,
    symbols,
    categories,
  };
}

/**
 * Initializes the Module 2 Password Generator UI and event handlers.
 */
function initPasswordGenerator() {
  const outputInput = document.getElementById("generated-password");
  const toggleVisibilityBtn = document.getElementById("toggle-generated-visibility");
  const copyBtn = document.getElementById("copy-password");
  const regenerateBtn = document.getElementById("regenerate-password");
  const clearBtn = document.getElementById("clear-generated");
  const generateBtn = document.getElementById("generate-password-btn");

  const lengthRange = document.getElementById("password-length-range");
  const lengthNumber = document.getElementById("password-length-number");

  const uppercaseCheckbox = document.getElementById("include-uppercase");
  const lowercaseCheckbox = document.getElementById("include-lowercase");
  const numbersCheckbox = document.getElementById("include-numbers");
  const symbolsCheckbox = document.getElementById("include-symbols");

  const excludeSimilarCheckbox = document.getElementById("exclude-similar");
  const avoidRepeatedCheckbox = document.getElementById("avoid-repeated");
  const excludeAmbiguousCheckbox = document.getElementById("exclude-ambiguous");
  const requireAllCheckbox = document.getElementById("require-all-categories");

  const statusEl = document.getElementById("generator-status");
  const errorEl = document.getElementById("generator-error");

  const detailLengthEl = document.getElementById("detail-length");
  const detailUppercaseEl = document.getElementById("detail-uppercase");
  const detailLowercaseEl = document.getElementById("detail-lowercase");
  const detailNumbersEl = document.getElementById("detail-numbers");
  const detailSymbolsEl = document.getElementById("detail-symbols");
  const detailCategoriesEl = document.getElementById("detail-categories");

  if (!outputInput || !generateBtn || !lengthRange || !lengthNumber) {
    return;
  }

  let statusTimerId = null;

  function setStatus(message) {
    if (statusTimerId) {
      clearTimeout(statusTimerId);
      statusTimerId = null;
    }
    if (statusEl) {
      statusEl.textContent = message;
    }
    if (message) {
      statusTimerId = setTimeout(() => {
        if (statusEl) {
          statusEl.textContent = "";
        }
        statusTimerId = null;
      }, 2500);
    }
  }

  function setError(message) {
    if (errorEl) {
      errorEl.textContent = message;
    }
  }

  function updateDetailsUI(password) {
    const details = getPasswordDetails(password);
    if (detailLengthEl) detailLengthEl.textContent = String(details.length);
    if (detailUppercaseEl) detailUppercaseEl.textContent = String(details.uppercase);
    if (detailLowercaseEl) detailLowercaseEl.textContent = String(details.lowercase);
    if (detailNumbersEl) detailNumbersEl.textContent = String(details.numbers);
    if (detailSymbolsEl) detailSymbolsEl.textContent = String(details.symbols);
    if (detailCategoriesEl) detailCategoriesEl.textContent = String(details.categories);
  }

  function readOptions() {
    const rawLength = lengthNumber.value.trim();
    const parsedLength = rawLength === "" ? NaN : Number(rawLength);

    return {
      length: parsedLength,
      includeUppercase: Boolean(uppercaseCheckbox && uppercaseCheckbox.checked),
      includeLowercase: Boolean(lowercaseCheckbox && lowercaseCheckbox.checked),
      includeNumbers: Boolean(numbersCheckbox && numbersCheckbox.checked),
      includeSymbols: Boolean(symbolsCheckbox && symbolsCheckbox.checked),
      excludeSimilar: Boolean(excludeSimilarCheckbox && excludeSimilarCheckbox.checked),
      avoidRepeated: Boolean(avoidRepeatedCheckbox && avoidRepeatedCheckbox.checked),
      excludeAmbiguous: Boolean(excludeAmbiguousCheckbox && excludeAmbiguousCheckbox.checked),
      requireAllCategories: Boolean(requireAllCheckbox && requireAllCheckbox.checked),
    };
  }

  function handleGenerate() {
    setStatus("");
    setError("");

    try {
      const result = generatePasswordFromOptions(readOptions());
      if (result.error) {
        setError(result.error);
        return;
      }

      outputInput.value = result.password;
      updateDetailsUI(result.password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred while generating the password.");
    }
  }

  // Keep range slider and number input synchronized.
  lengthRange.addEventListener("input", () => {
    lengthNumber.value = lengthRange.value;
    setError("");
  });

  lengthNumber.addEventListener("input", () => {
    const value = Number(lengthNumber.value);
    if (
      Number.isInteger(value) &&
      value >= MIN_PASSWORD_LENGTH &&
      value <= MAX_PASSWORD_LENGTH
    ) {
      lengthRange.value = String(value);
      setError("");
    }
  });

  generateBtn.addEventListener("click", handleGenerate);

  if (regenerateBtn) {
    regenerateBtn.addEventListener("click", handleGenerate);
  }

  if (toggleVisibilityBtn) {
    toggleVisibilityBtn.addEventListener("click", () => {
      const isHidden = outputInput.type === "password";
      outputInput.type = isHidden ? "text" : "password";
      toggleVisibilityBtn.textContent = isHidden ? "Hide" : "Show";
      toggleVisibilityBtn.setAttribute("aria-pressed", String(!isHidden));
      toggleVisibilityBtn.setAttribute(
        "aria-label",
        isHidden ? "Hide generated password" : "Show generated password"
      );
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      setError("");
      setStatus("");

      const password = outputInput.value;
      if (!password) {
        setError("Generate a password first before copying.");
        return;
      }

      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        setError("Clipboard access is unavailable. Please select and copy the password manually.");
        return;
      }

      try {
        await navigator.clipboard.writeText(password);
        setStatus("Password copied to clipboard.");
      } catch {
        setError("Unable to copy password to clipboard. Please copy it manually.");
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      outputInput.value = "";
      outputInput.type = "text";
      if (toggleVisibilityBtn) {
        toggleVisibilityBtn.textContent = "Hide";
        toggleVisibilityBtn.setAttribute("aria-pressed", "false");
        toggleVisibilityBtn.setAttribute("aria-label", "Hide generated password");
      }
      updateDetailsUI("");
      setStatus("");
      setError("");
    });
  }
}


const COMMON_PASSWORDS = new Set([
  "123456",
  "1234567",
  "12345678",
  "123456789",
  "1234567890",
  "000000",
  "111111",
  "123123",
  "654321",
  "password",
  "passw0rd",
  "password1",
  "password123",
  "qwerty",
  "qwerty123",
  "qwertyuiop",
  "asdfghjkl",
  "zxcvbnm",
  "1qaz2wsx",
  "qazwsx",
  "abc123",
  "letmein",
  "welcome",
  "admin",
  "administrator",
  "iloveyou",
  "monkey",
  "dragon",
  "sunshine",
  "princess",
  "master",
  "shadow",
  "trustno1",
  "football",
  "baseball",
  "soccer",
  "hockey",
  "superman",
  "batman",
  "starwars",
  "pokemon",
  "matrix",
  "michael",
  "ashley",
  "charlie",
  "daniel",
  "bailey",
  "jordan",
  "hunter",
  "buster",
  "ranger",
  "killer",
  "login",
  "user",
  "guest",
  "test",
  "secret",
  "default",
  "changeme",
  "freedom",
  "whatever",
  "summer",
  "winter",
  "spring",
  "autumn",
  "flower",
  "cookie",
  "muffin",
  "cheese",
  "pepper",
  "ginger",
  "computer",
  "internet",
  "security",
]);

const KEYBOARD_SEQUENCES = [
  "qwertyuiop",
  "asdfghjkl",
  "zxcvbnm",
  "1234567890",
  "qazwsxedcrfvtgbyhnujmikolp",
];

const LEET_MAP = {
  "@": "a",
  "4": "a",
  "0": "o",
  "1": "i",
  "!": "i",
  "3": "e",
  "$": "s",
  "5": "s",
  "7": "t",
  "+": "t",
};

/**
 * Normalizes basic leetspeak substitutions for dictionary pattern matching.
 * @param {string} value
 * @returns {string}
 */
function normalizeLeetspeak(value) {
  return value
    .toLowerCase()
    .split("")
    .map((char) => LEET_MAP[char] || char)
    .join("");
}

/**
 * Checks whether the password matches or embeds a common password/dictionary word.
 * @param {string} password
 * @returns {{ exactCommon: boolean, containsCommon: boolean, matchedWord: string | null, coverageRatio: number }}
 */
function detectCommonPasswordPatterns(password) {
  const lower = password.toLowerCase();
  const normalized = normalizeLeetspeak(password);

  if (COMMON_PASSWORDS.has(lower) || COMMON_PASSWORDS.has(normalized)) {
    return {
      exactCommon: true,
      containsCommon: true,
      matchedWord: lower,
      coverageRatio: 1,
    };
  }

  let longestMatch = "";
  for (const word of COMMON_PASSWORDS) {
    if (word.length < 4) continue;
    if (lower.includes(word) || normalized.includes(word)) {
      if (word.length > longestMatch.length) {
        longestMatch = word;
      }
    }
  }

  if (longestMatch) {
    return {
      exactCommon: false,
      containsCommon: true,
      matchedWord: longestMatch,
      coverageRatio: longestMatch.length / password.length,
    };
  }

  return {
    exactCommon: false,
    containsCommon: false,
    matchedWord: null,
    coverageRatio: 0,
  };
}

/**
 * Detects runs of 3+ identical characters and repeated cyclic patterns (e.g., "abcabc").
 * @param {string} password
 * @returns {{ repeatedRuns: number, hasCyclicPattern: boolean }}
 */
function detectRepeatedPatterns(password) {
  const runMatches = password.match(/(.)\1{2,}/g);
  const repeatedRuns = runMatches ? runMatches.length : 0;

  let hasCyclicPattern = false;
  const len = password.length;
  for (let chunkLen = 1; chunkLen <= Math.floor(len / 2); chunkLen += 1) {
    if (len % chunkLen !== 0) continue;
    const chunk = password.slice(0, chunkLen);
    if (chunk.repeat(len / chunkLen) === password) {
      hasCyclicPattern = true;
      break;
    }
  }

  return { repeatedRuns, hasCyclicPattern };
}

/**
 * Detects ascending or descending alphabetical or numeric sequences of length >= 3.
 * @param {string} password
 * @returns {number} Number of distinct sequence runs detected.
 */
function detectSequentialPatterns(password) {
  const lower = password.toLowerCase();
  let count = 0;
  let i = 0;

  while (i < lower.length - 2) {
    const c1 = lower.charCodeAt(i);
    const c2 = lower.charCodeAt(i + 1);
    const c3 = lower.charCodeAt(i + 2);

    const sameAlphaGroup =
      c1 >= 97 && c1 <= 122 && c2 >= 97 && c2 <= 122 && c3 >= 97 && c3 <= 122;
    const sameDigitGroup =
      c1 >= 48 && c1 <= 57 && c2 >= 48 && c2 <= 57 && c3 >= 48 && c3 <= 57;

    if (sameAlphaGroup || sameDigitGroup) {
      const diff1 = c2 - c1;
      const diff2 = c3 - c2;
      if ((diff1 === 1 || diff1 === -1) && diff1 === diff2) {
        count += 1;
        let end = i + 2;
        while (
          end + 1 < lower.length &&
          lower.charCodeAt(end + 1) - lower.charCodeAt(end) === diff1
        ) {
          const nextCode = lower.charCodeAt(end + 1);
          const stillValid = sameAlphaGroup
            ? nextCode >= 97 && nextCode <= 122
            : nextCode >= 48 && nextCode <= 57;
          if (!stillValid) break;
          end += 1;
        }
        i = end + 1;
        continue;
      }
    }

    i += 1;
  }

  return count;
}

/**
 * Detects common QWERTY keyboard row/column walk patterns of length >= 4.
 * @param {string} password
 * @returns {number}
 */
function detectKeyboardPatterns(password) {
  const lower = password.toLowerCase();
  const seenMatches = new Set();

  for (const row of KEYBOARD_SEQUENCES) {
    const reversed = row.split("").reverse().join("");
    for (const seq of [row, reversed]) {
      for (let start = 0; start <= seq.length - 4; start += 1) {
        const sub = seq.slice(start, start + 4);
        if (lower.includes(sub)) {
          seenMatches.add(sub);
        }
      }
    }
  }

  return seenMatches.size;
}

/**
 * Detects predictable structure such as CapitalizedWord + digits/year + symbol.
 * @param {string} password
 * @returns {{ hasYearPattern: boolean, hasPredictableFormat: boolean }}
 */
function detectPredictableCombinations(password) {
  const hasYearPattern = /(19\d{2}|20\d{2})/.test(password);
  const hasPredictableFormat = /^[A-Z][a-z]{2,}\d{1,4}[!@#$%^&*()?._-]?$/.test(password);
  return { hasYearPattern, hasPredictableFormat };
}

/**
 * Maps a numeric 0-100 score to the 5 application strength levels.
 * @param {number} score
 * @returns {{ level: string, label: string }}
 */
function classifyStrengthScore(score) {
  if (score <= 20) return { level: "too-weak", label: "Too Weak" };
  if (score <= 40) return { level: "weak", label: "Weak" };
  if (score <= 60) return { level: "medium", label: "Medium" };
  if (score <= 80) return { level: "strong", label: "Strong" };
  return { level: "very-strong", label: "Very Strong" };
}

/**
 * Evaluates a password locally using multi-factor heuristics (length, diversity,
 * uniqueness, common passwords, repetitions, sequences, keyboard walks, and predictable formats).
 * @param {string} password
 * @returns {{
 *   score: number,
 *   level: string,
 *   label: string,
 *   assessment: string,
 *   details: object
 * }}
 */
function evaluatePasswordStrength(password) {
  const length = password.length;
  const uniqueCount = new Set(password.split("")).size;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const categoryCount = [hasUpper, hasLower, hasNumber, hasSymbol].filter(Boolean).length;

  // 1. Length score (0-40)
  let lengthScore = 0;
  if (length < 6) {
    lengthScore = length * 2;
  } else if (length < 8) {
    lengthScore = 12 + (length - 6) * 3;
  } else if (length < 12) {
    lengthScore = 18 + (length - 8) * 2.5;
  } else if (length < 16) {
    lengthScore = 28 + (length - 12) * 2;
  } else if (length < 24) {
    lengthScore = 36 + Math.min(4, (length - 16) * 0.5);
  } else {
    lengthScore = 40;
  }

  // 2. Character variety score (0-25)
  let varietyScore = categoryCount * 5;
  if (categoryCount >= 3 || (length >= 16 && categoryCount >= 2)) {
    varietyScore += 5;
  }
  if (uniqueCount <= 3) {
    varietyScore = Math.min(varietyScore, 4);
  }

  // 3. Uniqueness score (0-25)
  const uniqueBase = Math.min(20, uniqueCount * 1.4);
  const ratioBonus = length >= 8 ? Math.round((uniqueCount / length) * 5) : 0;
  const uniquenessScore = Math.min(25, uniqueBase + ratioBonus);

  // 4. Length milestone bonus (0-10)
  let milestoneBonus = 0;
  if (length >= 12 && uniqueCount >= 8) milestoneBonus += 5;
  if (length >= 16 && uniqueCount >= 12) milestoneBonus += 5;

  const baseTotal = lengthScore + varietyScore + uniquenessScore + milestoneBonus;
  let score = baseTotal;

  // 5. Pattern & predictability penalties
  const commonCheck = detectCommonPasswordPatterns(password);
  const repeatCheck = detectRepeatedPatterns(password);
  const sequenceCount = detectSequentialPatterns(password);
  const keyboardCount = detectKeyboardPatterns(password);
  const predictableCheck = detectPredictableCombinations(password);

  let penaltyTotal = 0;
  if (commonCheck.exactCommon) {
    penaltyTotal += 55;
  } else if (commonCheck.containsCommon) {
    penaltyTotal += commonCheck.coverageRatio >= 0.5 ? 35 : 15;
  }

  if (repeatCheck.repeatedRuns > 0) {
    penaltyTotal += Math.min(25, repeatCheck.repeatedRuns * 10);
  }
  if (repeatCheck.hasCyclicPattern) {
    penaltyTotal += 15;
  }
  if (sequenceCount > 0) {
    penaltyTotal += Math.min(25, sequenceCount * 12);
  }
  if (keyboardCount > 0) {
    penaltyTotal += Math.min(25, keyboardCount * 15);
  }
  if (predictableCheck.hasPredictableFormat) {
    penaltyTotal += 15;
  } else if (predictableCheck.hasYearPattern && length < 16) {
    penaltyTotal += 10;
  }

  score -= penaltyTotal;

  // 6. Caps for fundamental weaknesses
  let capApplied = false;
  const preCapScore = score;
  if (commonCheck.exactCommon) {
    score = Math.min(score, 15);
  } else if (commonCheck.containsCommon && commonCheck.coverageRatio >= 0.5) {
    score = Math.min(score, 40);
  }

  if (uniqueCount <= 2) {
    score = Math.min(score, 15);
  }
  if (length < 6) {
    score = Math.min(score, 20);
  } else if (length < 8) {
    score = Math.min(score, 35);
  } else if (length < 10 && categoryCount === 1) {
    score = Math.min(score, 30);
  }
  if (score < preCapScore) {
    capApplied = true;
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const { level, label } = classifyStrengthScore(score);

  const issueNotes = [];
  if (commonCheck.exactCommon) {
    issueNotes.push("it matches a widely known common password");
  } else if (commonCheck.containsCommon) {
    issueNotes.push("it includes a common word or password pattern");
  }
  if (length < 12) {
    issueNotes.push("it is shorter than 12 characters");
  }
  if (repeatCheck.repeatedRuns > 0 || repeatCheck.hasCyclicPattern) {
    issueNotes.push("it contains repeated characters or patterns");
  }
  if (sequenceCount > 0) {
    issueNotes.push("it includes sequential characters");
  }
  if (keyboardCount > 0) {
    issueNotes.push("it includes a predictable keyboard sequence");
  }
  if (predictableCheck.hasPredictableFormat) {
    issueNotes.push("it follows a predictable word-and-number structure");
  }
  if (categoryCount < 3 && length < 16) {
    issueNotes.push("it uses limited character variety");
  }

  let assessment = "";
  if (issueNotes.length === 0) {
    if (score >= 81) {
      assessment =
        "This password has strong length, high character uniqueness, and no obvious predictable patterns detected.";
    } else {
      assessment =
        "This password shows solid length and variety without major predictable patterns, though extra length would make it stronger.";
    }
  } else {
    const summaryList = issueNotes.slice(0, 2).join(" and ");
    assessment = `Rated ${label} because ${summaryList}.`;
  }

  return {
    score,
    level,
    label,
    assessment,
    details: {
      length,
      uniqueCount,
      hasUpper,
      hasLower,
      hasNumber,
      hasSymbol,
      categoryCount,
      commonCheck,
      repeatCheck,
      sequenceCount,
      keyboardCount,
      predictableCheck,
      scoreBreakdown: {
        lengthScore: Math.round(lengthScore),
        varietyScore: Math.round(varietyScore),
        uniquenessScore: Math.round(uniquenessScore),
        milestoneBonus,
        penaltyTotal,
        capApplied,
      },
    },
  };
}

/**
 * Generates structured security report indicators, weaknesses, tailored suggestions,
 * and score explanations without including the raw password text.
 * @param {ReturnType<typeof evaluatePasswordStrength>} evaluation
 * @returns {{
 *   varietyLabel: string,
 *   indicators: Array<{ name: string, status: string, statusKey: string, detail: string }>,
 *   weaknesses: string[],
 *   suggestions: string[],
 *   explanation: { howAssessed: string, contributions: string, weaknessesSummary: string, improvementSummary: string }
 * }}
 */
function buildSecurityReport(evaluation) {
  const { score, label, details } = evaluation;
  const {
    length,
    uniqueCount,
    hasUpper,
    hasLower,
    hasNumber,
    hasSymbol,
    categoryCount,
    commonCheck,
    repeatCheck,
    sequenceCount,
    keyboardCount,
    predictableCheck,
    scoreBreakdown,
  } = details;

  const activeTypes = [];
  if (hasUpper) activeTypes.push("uppercase");
  if (hasLower) activeTypes.push("lowercase");
  if (hasNumber) activeTypes.push("numbers");
  if (hasSymbol) activeTypes.push("symbols");
  const varietyLabel = `${categoryCount} of 4 (${activeTypes.join(", ") || "none"})`;

  const indicators = [];
  const weaknesses = [];
  const suggestions = [];

  // 1. Length assessment
  if (length < 8) {
    indicators.push({
      name: "Length Assessment",
      status: "Warning",
      statusKey: "warning",
      detail: `Only ${length} characters long. Passwords under 8 characters are vulnerable to fast guessing.`,
    });
    weaknesses.push("Password is very short (under 8 characters).");
    suggestions.push("Increase password length to at least 12–16 characters.");
  } else if (length < 12) {
    indicators.push({
      name: "Length Assessment",
      status: "Needs Improvement",
      statusKey: "needs-improvement",
      detail: `${length} characters long. Reaching 12–16+ characters significantly improves resistance.`,
    });
    weaknesses.push("Length is under 12 characters.");
    suggestions.push("Increase password length to 12–16+ characters for stronger protection.");
  } else if (length < 16) {
    indicators.push({
      name: "Length Assessment",
      status: "Good",
      statusKey: "good",
      detail: `${length} characters long. Meets general minimum length recommendations.`,
    });
    if (score < 81) {
      suggestions.push("Extending length to 16+ characters would provide additional security margin.");
    }
  } else {
    indicators.push({
      name: "Length Assessment",
      status: "Good",
      statusKey: "good",
      detail: `${length} characters long. Strong overall length.`,
    });
  }

  // 2. Character diversity assessment (explicitly avoids equating 4 categories with security)
  if (categoryCount === 4 && uniqueCount <= 4) {
    indicators.push({
      name: "Character Diversity",
      status: "Needs Improvement",
      statusKey: "needs-improvement",
      detail: `All 4 character types appear, but only ${uniqueCount} unique characters are used.`,
    });
    weaknesses.push("Uses very few unique characters despite mixing character types.");
    suggestions.push("Use more distinct, non-repeating characters across the password.");
  } else if (categoryCount === 4) {
    indicators.push({
      name: "Character Diversity",
      status: "Good",
      statusKey: "good",
      detail: "Includes uppercase, lowercase, numbers, and symbols (diversity helps, though randomness and length still matter).",
    });
  } else if (categoryCount >= 2) {
    const isLongPassphrase = length >= 16 && uniqueCount >= 10;
    indicators.push({
      name: "Character Diversity",
      status: isLongPassphrase ? "Good" : "Needs Improvement",
      statusKey: isLongPassphrase ? "good" : "needs-improvement",
      detail: `Uses ${categoryCount} of 4 character types (${uniqueCount} unique characters).`,
    });
    if (!isLongPassphrase) {
      weaknesses.push("Limited mix of character types.");
      suggestions.push("Mix uppercase letters, lowercase letters, numbers, and symbols.");
    }
  } else {
    indicators.push({
      name: "Character Diversity",
      status: "Warning",
      statusKey: "warning",
      detail: `Uses only 1 character type (${activeTypes[0] || "unknown"}).`,
    });
    weaknesses.push("Relies on a single character category.");
    suggestions.push("Combine multiple character categories instead of relying on only one type.");
  }

  // 3. Common pattern detection
  if (commonCheck.exactCommon || commonCheck.containsCommon) {
    indicators.push({
      name: "Common Patterns",
      status: "Detected",
      statusKey: "detected",
      detail: commonCheck.exactCommon
        ? "Matches a widely known common password."
        : "Contains a common password or dictionary word pattern.",
    });
    weaknesses.push(
      commonCheck.exactCommon
        ? "Matches a widely known common password."
        : "Includes a common word or predictable password stem."
    );
    suggestions.push("Avoid common passwords and dictionary words, even with letter-to-symbol substitutions.");
  } else {
    indicators.push({
      name: "Common Patterns",
      status: "Good",
      statusKey: "good",
      detail: "Did not match the built-in list of common passwords.",
    });
  }

  // 4. Repetition detection
  const hasLowUniqueRatio = length >= 6 && uniqueCount / length < 0.45;
  if (repeatCheck.repeatedRuns > 0 || repeatCheck.hasCyclicPattern || hasLowUniqueRatio) {
    indicators.push({
      name: "Repetition Check",
      status: "Detected",
      statusKey: "detected",
      detail: "Repeated characters or repeating character chunks were detected.",
    });
    weaknesses.push("Contains repeated characters or repeating patterns.");
    suggestions.push("Avoid repeated characters or repeating short patterns.");
  } else {
    indicators.push({
      name: "Repetition Check",
      status: "Good",
      statusKey: "good",
      detail: "No excessive character repetition detected.",
    });
  }

  // 5. Sequential pattern detection
  if (sequenceCount > 0) {
    indicators.push({
      name: "Sequential Patterns",
      status: "Detected",
      statusKey: "detected",
      detail: "Contains ascending or descending letter or number sequences.",
    });
    weaknesses.push("Includes sequential letters or numbers.");
    suggestions.push("Remove predictable sequences such as consecutive letters or digits.");
  } else {
    indicators.push({
      name: "Sequential Patterns",
      status: "Good",
      statusKey: "good",
      detail: "No alphabetical or numerical sequences detected.",
    });
  }

  // 6. Predictability assessment
  const highPredictability =
    keyboardCount > 0 ||
    predictableCheck.hasPredictableFormat ||
    commonCheck.exactCommon ||
    (commonCheck.containsCommon && commonCheck.coverageRatio >= 0.5);
  const moderatePredictability =
    !highPredictability && (predictableCheck.hasYearPattern || commonCheck.containsCommon);

  if (highPredictability) {
    indicators.push({
      name: "Predictability",
      status: "Warning",
      statusKey: "warning",
      detail:
        keyboardCount > 0
          ? "Keyboard walk pattern detected, making guesses much easier."
          : "Follows a predictable word, number, or common password structure.",
    });
    if (keyboardCount > 0) {
      weaknesses.push("Contains a keyboard row or column walk pattern.");
      suggestions.push("Avoid keyboard patterns (adjacent keys in a row or column).");
    }
    if (predictableCheck.hasPredictableFormat) {
      weaknesses.push("Follows a predictable capitalized word + numbers + symbol pattern.");
      suggestions.push("Avoid predictable structures like a word followed by digits or a year.");
    }
  } else if (moderatePredictability) {
    indicators.push({
      name: "Predictability",
      status: "Needs Improvement",
      statusKey: "needs-improvement",
      detail: "Includes a year-like number or common word segment that reduces unpredictability.",
    });
    if (predictableCheck.hasYearPattern) {
      weaknesses.push("Contains a year-like 4-digit pattern.");
      suggestions.push("Avoid using years, dates, or personal information.");
    }
  } else {
    indicators.push({
      name: "Predictability",
      status: "Good",
      statusKey: "good",
      detail: "No obvious keyboard walks or predictable formatting detected.",
    });
  }

  if (weaknesses.length === 0) {
    weaknesses.push("No major structural or pattern weaknesses were detected by local checks.");
  }

  if (score < 61) {
    suggestions.push("Avoid reusing this password across multiple accounts, and consider generating a random one.");
  } else if (suggestions.length === 0) {
    suggestions.push("Use this password for a single account only and avoid reusing it elsewhere.");
    suggestions.push("Store unique passwords in a trusted password manager instead of relying on memory.");
  }

  const howAssessed =
    "The local analyzer combines points for length (up to 40), character variety (up to 25), character uniqueness (up to 25), and length milestones (up to 10), then subtracts penalties for common passwords, repetitions, sequences, keyboard patterns, and predictable structures.";

  const contributions = `Score breakdown: ${scoreBreakdown.lengthScore} length + ${scoreBreakdown.varietyScore} variety + ${scoreBreakdown.uniquenessScore} uniqueness + ${scoreBreakdown.milestoneBonus} milestone bonus − ${scoreBreakdown.penaltyTotal} penalties${scoreBreakdown.capApplied ? " (capped due to a core weakness)" : ""} = ${score} / 100 (${label}).`;

  const weaknessesSummary =
    weaknesses.length === 1 && weaknesses[0].startsWith("No major")
      ? "Weaknesses detected: None from the built-in local pattern checks."
      : `Weaknesses detected: ${weaknesses.join(" ")}`;

  const improvementSummary = `How to improve: ${suggestions[0]}`;

  return {
    varietyLabel,
    indicators,
    weaknesses,
    suggestions,
    explanation: {
      howAssessed,
      contributions,
      weaknessesSummary,
      improvementSummary,
    },
  };
}

/**
 * Initializes the Module 3 Password Strength Checker UI and event handlers.
 */
function initPasswordStrengthChecker() {
  const passwordInput = document.getElementById("strength-password-input");
  const toggleVisibilityBtn = document.getElementById("toggle-strength-visibility");
  const analyzeBtn = document.getElementById("analyze-password-btn");
  const clearBtn = document.getElementById("clear-strength-btn");

  const statusEl = document.getElementById("strength-status");
  const errorEl = document.getElementById("strength-error");
  const resultContainer = document.getElementById("strength-result");

  const labelEl = document.getElementById("strength-label");
  const scoreEl = document.getElementById("strength-score");
  const barTrackEl = document.getElementById("strength-bar-track");
  const barFillEl = document.getElementById("strength-bar-fill");
  const assessmentEl = document.getElementById("strength-assessment");

  const reportLengthEl = document.getElementById("report-length");
  const reportVarietyEl = document.getElementById("report-variety");
  const reportIndicatorsEl = document.getElementById("report-indicators");
  const reportWeaknessesEl = document.getElementById("report-weaknesses");
  const reportSuggestionsEl = document.getElementById("report-suggestions");
  const whyScoreDetailsEl = document.getElementById("why-score-details");
  const whyAssessedEl = document.getElementById("why-assessed");
  const whyContributionsEl = document.getElementById("why-contributions");
  const whyWeaknessesEl = document.getElementById("why-weaknesses");
  const whyImproveEl = document.getElementById("why-improve");

  if (!passwordInput || !analyzeBtn || !resultContainer) {
    return;
  }

  let hasAnalyzed = false;

  function setError(message) {
    if (errorEl) {
      errorEl.textContent = message;
    }
  }

  function setStatus(message) {
    if (statusEl) {
      statusEl.textContent = message;
    }
  }

  function renderListItems(listEl, items) {
    if (!listEl) return;
    listEl.textContent = "";
    for (const item of items) {
      const li = document.createElement("li");
      li.textContent = item;
      listEl.appendChild(li);
    }
  }

  function renderIndicators(indicators) {
    if (!reportIndicatorsEl) return;
    reportIndicatorsEl.textContent = "";
    for (const indicator of indicators) {
      const card = document.createElement("div");
      card.className = "indicator-card";

      const top = document.createElement("div");
      top.className = "indicator-top";

      const name = document.createElement("span");
      name.className = "indicator-name";
      name.textContent = indicator.name;

      const status = document.createElement("span");
      status.className = "indicator-status";
      status.setAttribute("data-status", indicator.statusKey);
      status.textContent = indicator.status;

      const detail = document.createElement("p");
      detail.className = "indicator-detail";
      detail.textContent = indicator.detail;

      top.appendChild(name);
      top.appendChild(status);
      card.appendChild(top);
      card.appendChild(detail);
      reportIndicatorsEl.appendChild(card);
    }
  }

  function resetResultUI() {
    resultContainer.hidden = true;
    hasAnalyzed = false;
    if (labelEl) {
      labelEl.textContent = "—";
      labelEl.setAttribute("data-level", "");
    }
    if (scoreEl) {
      scoreEl.textContent = "0 / 100";
    }
    if (barFillEl) {
      barFillEl.style.width = "0%";
      barFillEl.setAttribute("data-level", "");
    }
    if (barTrackEl) {
      barTrackEl.setAttribute("aria-valuenow", "0");
      barTrackEl.setAttribute("aria-valuetext", "0 out of 100");
    }
    if (assessmentEl) {
      assessmentEl.textContent = "";
    }
    if (reportLengthEl) reportLengthEl.textContent = "0";
    if (reportVarietyEl) reportVarietyEl.textContent = "0 of 4";
    if (reportIndicatorsEl) reportIndicatorsEl.textContent = "";
    if (reportWeaknessesEl) reportWeaknessesEl.textContent = "";
    if (reportSuggestionsEl) reportSuggestionsEl.textContent = "";
    if (whyScoreDetailsEl) whyScoreDetailsEl.open = false;
    if (whyAssessedEl) whyAssessedEl.textContent = "";
    if (whyContributionsEl) whyContributionsEl.textContent = "";
    if (whyWeaknessesEl) whyWeaknessesEl.textContent = "";
    if (whyImproveEl) whyImproveEl.textContent = "";
  }

  function runAnalysis() {
    setError("");
    setStatus("");

    const password = passwordInput.value;
    if (!password) {
      resetResultUI();
      setError("Please enter a password to analyze.");
      return;
    }

    if (password.trim().length === 0) {
      resetResultUI();
      setError("Password cannot consist solely of spaces.");
      return;
    }

    const evaluation = evaluatePasswordStrength(password);
    const report = buildSecurityReport(evaluation);

    if (labelEl) {
      labelEl.textContent = evaluation.label;
      labelEl.setAttribute("data-level", evaluation.level);
    }
    if (scoreEl) {
      scoreEl.textContent = `${evaluation.score} / 100`;
    }
    if (barFillEl) {
      barFillEl.style.width = `${evaluation.score}%`;
      barFillEl.setAttribute("data-level", evaluation.level);
    }
    if (barTrackEl) {
      barTrackEl.setAttribute("aria-valuenow", String(evaluation.score));
      barTrackEl.setAttribute(
        "aria-valuetext",
        `${evaluation.score} out of 100 (${evaluation.label})`
      );
    }
    if (assessmentEl) {
      assessmentEl.textContent = evaluation.assessment;
    }

    if (reportLengthEl) {
      reportLengthEl.textContent = `${evaluation.details.length} characters`;
    }
    if (reportVarietyEl) {
      reportVarietyEl.textContent = report.varietyLabel;
    }
    renderIndicators(report.indicators);
    renderListItems(reportWeaknessesEl, report.weaknesses);
    renderListItems(reportSuggestionsEl, report.suggestions);

    if (whyAssessedEl) whyAssessedEl.textContent = report.explanation.howAssessed;
    if (whyContributionsEl) whyContributionsEl.textContent = report.explanation.contributions;
    if (whyWeaknessesEl) whyWeaknessesEl.textContent = report.explanation.weaknessesSummary;
    if (whyImproveEl) whyImproveEl.textContent = report.explanation.improvementSummary;

    resultContainer.hidden = false;
    hasAnalyzed = true;
  }

  analyzeBtn.addEventListener("click", runAnalysis);

  passwordInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      runAnalysis();
    }
  });

  passwordInput.addEventListener("input", () => {
    setError("");
    if (hasAnalyzed) {
      resetResultUI();
      setStatus("Password changed. Click Analyze Password to evaluate the updated input.");
    } else {
      setStatus("");
    }
  });

  if (toggleVisibilityBtn) {
    toggleVisibilityBtn.addEventListener("click", () => {
      const isHidden = passwordInput.type === "password";
      passwordInput.type = isHidden ? "text" : "password";
      toggleVisibilityBtn.textContent = isHidden ? "Hide" : "Show";
      toggleVisibilityBtn.setAttribute("aria-pressed", String(isHidden));
      toggleVisibilityBtn.setAttribute(
        "aria-label",
        isHidden ? "Hide entered password" : "Show entered password"
      );
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      passwordInput.value = "";
      passwordInput.type = "password";
      if (toggleVisibilityBtn) {
        toggleVisibilityBtn.textContent = "Show";
        toggleVisibilityBtn.setAttribute("aria-pressed", "false");
        toggleVisibilityBtn.setAttribute("aria-label", "Show entered password");
      }
      setError("");
      setStatus("");
      resetResultUI();
    });
  }
}
