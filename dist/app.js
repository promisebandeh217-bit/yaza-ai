(function startYazaApp() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (r) { r.unregister(); });
    }).catch(function () {});
  }

  const FIREBASE_API_KEY = "AIzaSyDPxHbo3jobqQUF4mSJNkTqpRVFTK8Tu6U";
  const PROJECT_ID = "yaza-ai-d5ed4";
  const idHost = "identitytoolkit." + "googleapis.com";
  const tokenHost = "securetoken." + "googleapis.com";
  const fsHost = "firestore." + "googleapis.com";
  const FENCE = String.fromCharCode(96, 96, 96);
  const TICK = String.fromCharCode(96);

  const UNLIMITED_EMAILS = new Set([
    "promisebandeh217@gmail.com",
    "promisebandeh6@gmail.com"
  ]);

  let currentUser = JSON.parse(localStorage.getItem("yaza_fb_user") || "null");
  let userMemoryNotes = localStorage.getItem("yaza_user_memory") || "";
  let userPlan = localStorage.getItem("yaza_user_plan") || "Free";
  let userPlanMeta = JSON.parse(localStorage.getItem("yaza_user_plan_meta") || "{}");
  let feedbackMap = JSON.parse(localStorage.getItem("yaza_feedback_map") || "{}");
  let isSignUpMode = false;
  let payLang = "en";

  const authScreen = document.getElementById("authScreen");
  const googleLoginBtn = document.getElementById("googleLoginBtn");
  const emailAuthForm = document.getElementById("emailAuthForm");
  const authEmail = document.getElementById("authEmail");
  const authPass = document.getElementById("authPass");
  const emailSubmitBtn = document.getElementById("emailSubmitBtn");
  const toggleAuthMode = document.getElementById("toggleAuthMode");
  const authError = document.getElementById("authError");
  const userLabel = document.getElementById("userLabel");
  const logoutBtn = document.getElementById("logoutBtn");
  const currentPlanBadge = document.getElementById("currentPlanBadge");
  const bannerBar = document.getElementById("bannerBar");

  const sidebar = document.getElementById("sidebar");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  const closeSidebarBtn = document.getElementById("closeSidebarBtn");
  const menuToggle = document.getElementById("menuToggle");
  const newChatBtn = document.getElementById("newChatBtn");
  const historyList = document.getElementById("historyList");
  const chatMenu = document.getElementById("chatMenu");
  const menuRenameBtn = document.getElementById("menuRenameBtn");
  const menuDeleteBtn = document.getElementById("menuDeleteBtn");

  const viewReceiptBtn = document.getElementById("viewReceiptBtn");
  const receiptModal = document.getElementById("receiptModal");
  const closeReceiptBtn = document.getElementById("closeReceiptBtn");
  const receiptDetailsBox = document.getElementById("receiptDetailsBox");

  const zoomModal = document.getElementById("zoomModal");
  const zoomImg = document.getElementById("zoomImg");
  const zoomInBtn = document.getElementById("zoomInBtn");
  const zoomOutBtn = document.getElementById("zoomOutBtn");
  const zoomResetBtn = document.getElementById("zoomResetBtn");
  const zoomDownloadBtn = document.getElementById("zoomDownloadBtn");
  const closeZoomBtn = document.getElementById("closeZoomBtn");
  let currentZoomScale = 1;

  const openMemoryBtn = document.getElementById("openMemoryBtn");
  const memModal = document.getElementById("memModal");
  const memNotesInput = document.getElementById("memNotesInput");
  const saveMemBtn = document.getElementById("saveMemBtn");
  const closeMemBtn = document.getElementById("closeMemBtn");

  const openUpgradeBtn = document.getElementById("openUpgradeBtn");
  const payModal = document.getElementById("payModal");
  const closePayBtn = document.getElementById("closePayBtn");
  const langToggleBtn = document.getElementById("langToggleBtn");
  const billMonthlyBtn = document.getElementById("billMonthlyBtn");
  const billYearlyBtn = document.getElementById("billYearlyBtn");
  const proPrice = document.getElementById("proPrice");
  const premierPrice = document.getElementById("premierPrice");
  const selectProBtn = document.getElementById("selectProBtn");
  const selectPremierBtn = document.getElementById("selectPremierBtn");
  const checkoutSection = document.getElementById("checkoutSection");
  const selectedPlanSummary = document.getElementById("selectedPlanSummary");
  const payInstructionsBox = document.getElementById("payInstructionsBox");
  const stripePayBtn = document.getElementById("stripePayBtn");
  const confirmLocalPayBtn = document.getElementById("confirmLocalPayBtn");
  const payStatusMsg = document.getElementById("payStatusMsg");

  const chatBox = document.getElementById("chatBox");
  const chatForm = document.getElementById("chatForm");
  const userInput = document.getElementById("userInput");
  const sendBtn = document.getElementById("sendBtn");
  const attachBtn = document.getElementById("attachBtn");
  const fileInput = document.getElementById("fileInput");
  const fileBadge = document.getElementById("fileBadge");
  const camBtn = document.getElementById("camBtn");
  const camInput = document.getElementById("camInput");
  const camModal = document.getElementById("camModal");
  const camVideo = document.getElementById("camVideo");
  const flipCamBtn = document.getElementById("flipCamBtn");
  const snapBtn = document.getElementById("snapBtn");
  const recVidBtn = document.getElementById("recVidBtn");
  const closeCamBtn = document.getElementById("closeCamBtn");
  const micBtn = document.getElementById("micBtn");
  const previewPane = document.getElementById("previewPane");
  const previewFrame = document.getElementById("previewFrame");
  const previewTitle = document.getElementById("previewTitle");
  const closePreviewBtn = document.getElementById("closePreviewBtn");

  let sessions = JSON.parse(localStorage.getItem("yaza_sessions") || "[]");
  let currentId = null;
  let menuTargetId = null;
  let pendingFile = null;
  let pendingImageBase64 = null;
  let pendingVideoUrl = null;
  let camStream = null;
  let camFacingMode = "user";
  let mediaRecorder = null;
  let recordedChunks = [];
  let billingCycle = "monthly";
  let selectedPlan = "Pro";

  function openImageZoom(imgSrc) {
    if (!zoomModal || !zoomImg || !imgSrc) return;
    currentZoomScale = 1;
    zoomImg.style.transform = "scale(1)";
    zoomImg.src = imgSrc;
    if (zoomDownloadBtn) {
      zoomDownloadBtn.href = imgSrc;
      zoomDownloadBtn.download = "Yaza_AI_" + Date.now() + ".png";
    }
    zoomModal.classList.add("open");
  }

  function updateZoomTransform() {
    if (!zoomImg) return;
    zoomImg.style.transform = "scale(" + currentZoomScale + ")";
    if (zoomResetBtn) zoomResetBtn.textContent = Math.round(currentZoomScale * 100) + "%";
  }

  if (zoomInBtn) zoomInBtn.onclick = function () { currentZoomScale = Math.min(3.5, currentZoomScale + 0.35); updateZoomTransform(); };
  if (zoomOutBtn) zoomOutBtn.onclick = function () { currentZoomScale = Math.max(0.5, currentZoomScale - 0.35); updateZoomTransform(); };
  if (zoomResetBtn) zoomResetBtn.onclick = function () { currentZoomScale = 1; updateZoomTransform(); };
  if (zoomImg) zoomImg.onclick = function () { currentZoomScale = currentZoomScale > 1 ? 1 : 2; updateZoomTransform(); };
  if (closeZoomBtn) closeZoomBtn.onclick = function () { zoomModal.classList.remove("open"); };

  function isOwnerAccount() {
    const email = (currentUser && currentUser.email || "").toLowerCase().trim();
    return UNLIMITED_EMAILS.has(email);
  }

  function formatReadableDate(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function evaluatePlanStatus() {
    if (openUpgradeBtn) openUpgradeBtn.style.display = "inline-block";

    if (isOwnerAccount()) {
      userPlan = "Premier";
      if (bannerBar) bannerBar.style.display = "none";
      if (currentPlanBadge) currentPlanBadge.style.display = "none";
      if (viewReceiptBtn) viewReceiptBtn.style.display = "none";
      return;
    }

    const expIso = userPlanMeta.expiresAt || "";
    const expTime = expIso ? new Date(expIso).getTime() : 0;
    const now = Date.now();

    if (/^Pro|^Premier/i.test(userPlan) && expTime && now > expTime) {
      userPlan = "Free";
      localStorage.setItem("yaza_user_plan", "Free");
      if (bannerBar) {
        bannerBar.style.display = "block";
        bannerBar.textContent = "⏰ Your Yaza subscription expired on " + formatReadableDate(expIso) + ". You are now on Free — tap here to renew.";
        bannerBar.onclick = function () { payModal.classList.add("open"); };
      }
    } else if (/^Pro|^Premier/i.test(userPlan) && expTime) {
      const msLeft = expTime - now;
      const daysLeft = Math.ceil(msLeft / (24 * 60 * 60 * 1000));
      if (daysLeft <= 3 && bannerBar) {
        bannerBar.style.display = "block";
        bannerBar.textContent = daysLeft <= 1
          ? "⚠️ Your Yaza " + userPlan + " expires today (" + formatReadableDate(expIso) + ")! Tap to renew."
          : "⚠️ Reminder: Your Yaza " + userPlan + " expires in " + daysLeft + " days (" + formatReadableDate(expIso) + "). Tap to renew.";
        bannerBar.onclick = function () { payModal.classList.add("open"); };
      } else if (bannerBar) {
        bannerBar.style.display = "none";
      }
    } else if (bannerBar) {
      bannerBar.style.display = "none";
    }

    if (/^Pro|^Premier/i.test(userPlan)) {
      const expFormatted = formatReadableDate(expIso);
      if (currentPlanBadge) {
        currentPlanBadge.style.display = "inline-block";
        currentPlanBadge.textContent = expFormatted ? ("⚡ " + userPlan + " until " + expFormatted) : ("⚡ Yaza " + userPlan);
      }
      if (viewReceiptBtn) {
        viewReceiptBtn.style.display = userPlanMeta.receiptId ? "inline-block" : "none";
      }
    } else {
      if (currentPlanBadge) currentPlanBadge.style.display = "none";
      if (viewReceiptBtn) viewReceiptBtn.style.display = "none";
    }
  }

  function getEffectiveTier() {
    if (isOwnerAccount()) return "Premier";
    evaluatePlanStatus();
    return userPlan || "Free";
  }

  function isUnlimitedUser() {
    if (isOwnerAccount()) return true;
    return /^Pro|^Premier/i.test(getEffectiveTier());
  }

  function getUserUsageKey() {
    const email = (currentUser && currentUser.email || "guest").toLowerCase().trim();
    return "yaza_req_count_" + email;
  }

  function getUsedCount() {
    return Number(localStorage.getItem(getUserUsageKey()) || "0");
  }

  function incrementUsedCount() {
    const next = getUsedCount() + 1;
    localStorage.setItem(getUserUsageKey(), String(next));
    return next;
  }

  function openReceiptModal() {
    if (!receiptDetailsBox) return;
    const expFormatted = formatReadableDate(userPlanMeta.expiresAt) || "Active";
    const startFormatted = formatReadableDate(userPlanMeta.startedAt) || formatReadableDate(new Date().toISOString());
    receiptDetailsBox.innerHTML =
      "<div><strong>Receipt No:</strong> <code>" + (userPlanMeta.receiptId || "RCP-CONFIRMED") + "</code></div>" +
      "<div><strong>Account:</strong> " + ((currentUser && currentUser.email) || "") + "</div>" +
      "<div><strong>Plan Activated:</strong> Yaza " + userPlan + " (" + (userPlanMeta.cycle || "monthly") + ")</div>" +
      "<div><strong>Amount Paid:</strong> " + (userPlanMeta.amount || (userPlan === "Premier" ? "MWK 15,000" : "MWK 7,000")) + "</div>" +
      "<div><strong>Network:</strong> " + (userPlanMeta.provider || "Mobile Money") + "</div>" +
      "<div><strong>Transaction ID:</strong> <code>" + (userPlanMeta.txRef || "Verified") + "</code></div>" +
      "<div><strong>Start Date:</strong> " + startFormatted + "</div>" +
      "<div><strong>Valid Until:</strong> <strong style='color:#4ade80;'>" + expFormatted + "</strong></div>" +
      "<div><strong>Status:</strong> <span style='color:#4ade80;font-weight:800;'>APPROVED & ACTIVE</span></div>";
    receiptModal.classList.add("open");
  }

  if (viewReceiptBtn) viewReceiptBtn.onclick = openReceiptModal;
  if (closeReceiptBtn) closeReceiptBtn.onclick = function () { receiptModal.classList.remove("open"); };

  function getSelectedAmountMwk() {
    if (selectedPlan === "Premier") {
      return billingCycle === "yearly" ? "MWK 150,000" : "MWK 15,000";
    }
    return billingCycle === "yearly" ? "MWK 70,000" : "MWK 7,000";
  }

  function renderPaymentInstructions() {
    const amt = getSelectedAmountMwk();
    selectedPlanSummary.textContent = "Selected: Yaza " + selectedPlan + " — " + amt + " (" + (billingCycle === "monthly" ? "Monthly" : "Yearly") + ")";
    if (!payInstructionsBox) return;
    if (payLang === "ny") {
      payInstructionsBox.innerHTML =
        "<div><strong>Momwe Mungalipirire (Airtel Money / TNM Mpamba):</strong></div>" +
        "<div>1. Tumizani <strong>" + amt + "</strong> ku imodzi mwa manambala athu awa:</div>" +
        "<div style='margin-left:10px;'>• <strong>Airtel Money:</strong> <span style='color:#c4b5fd;font-weight:800;'>0992879788</span></div>" +
        "<div style='margin-left:10px;'>• <strong>TNM Mpamba:</strong> <span style='color:#c4b5fd;font-weight:800;'>0890803242</span></div>" +
        "<div>2. Sungani <strong>Transaction ID</strong> ya mu SMS ndipo lembani pansipa kuti tikutsegulireni.</div>";
    } else {
      payInstructionsBox.innerHTML =
        "<div><strong>How to Pay (Airtel Money / TNM Mpamba):</strong></div>" +
        "<div>1. Send <strong>" + amt + "</strong> to one of our official numbers:</div>" +
        "<div style='margin-left:10px;'>• <strong>Airtel Money:</strong> <span style='color:#c4b5fd;font-weight:800;'>0992879788</span></div>" +
        "<div style='margin-left:10px;'>• <strong>TNM Mpamba:</strong> <span style='color:#c4b5fd;font-weight:800;'>0890803242</span></div>" +
        "<div>2. Keep your SMS <strong>Transaction ID</strong> and submit your proof below.</div>";
    }
  }

  if (langToggleBtn) {
    langToggleBtn.onclick = function () {
      payLang = payLang === "en" ? "ny" : "en";
      langToggleBtn.textContent = payLang === "en" ? "🇲🇼 Chichewa" : "🇬🇧 English";
      renderPaymentInstructions();
    };
  }

  async function getValidIdToken(forceRefresh) {
    if (!currentUser) return "";
    const now = Date.now();
    const isExpired = !currentUser.tokenExpiresAt || now >= (currentUser.tokenExpiresAt - 120000);
    if ((forceRefresh || isExpired) && currentUser.refreshToken) {
      try {
        const r = await fetch("https://" + tokenHost + "/v1/token?key=" + FIREBASE_API_KEY, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(currentUser.refreshToken)
        });
        if (r.ok) {
          const d = await r.json();
          if (d.id_token) {
            currentUser.idToken = d.id_token;
            currentUser.refreshToken = d.refresh_token || currentUser.refreshToken;
            currentUser.tokenExpiresAt = Date.now() + (Number(d.expires_in || 3600) * 1000);
            localStorage.setItem("yaza_fb_user", JSON.stringify(currentUser));
            return currentUser.idToken;
          }
        }
      } catch (e) {}
    }
    return currentUser.idToken || "";
  }

  async function loadCloudData(user) {
    if (!user || !user.idToken) return;
    try {
      const token = await getValidIdToken();
      const tierRes = await fetch("https://" + fsHost + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/users/" + user.uid + "/profile/tier", {
        headers: { "Authorization": "Bearer " + token }
      });
      if (tierRes.ok) {
        const tierDoc = await tierRes.json();
        const f = tierDoc.fields || {};
        const cloudPlan = f.plan && f.plan.stringValue;
        const meta = {
          cycle: (f.cycle && f.cycle.stringValue) || "monthly",
          amount: (f.amount && f.amount.stringValue) || "",
          provider: (f.provider && f.provider.stringValue) || "",
          payerPhone: (f.payerPhone && f.payerPhone.stringValue) || "",
          txRef: (f.txRef && f.txRef.stringValue) || "",
          receiptId: (f.receiptId && f.receiptId.stringValue) || "",
          startedAt: (f.startedAt && f.startedAt.stringValue) || "",
          expiresAt: (f.expiresAt && f.expiresAt.stringValue) || "",
          lastPaymentStatus: (f.lastPaymentStatus && f.lastPaymentStatus.stringValue) || "",
          rejectionReason: (f.rejectionReason && f.rejectionReason.stringValue) || ""
        };
        const prevReceipt = userPlanMeta.receiptId || "";
        userPlanMeta = meta;
        localStorage.setItem("yaza_user_plan_meta", JSON.stringify(userPlanMeta));

        if (cloudPlan) {
          userPlan = cloudPlan;
          localStorage.setItem("yaza_user_plan", userPlan);
        }
        evaluatePlanStatus();

        if (!isOwnerAccount() && meta.lastPaymentStatus === "approved" && meta.receiptId && meta.receiptId !== prevReceipt && /^Pro|^Premier/i.test(userPlan)) {
          openReceiptModal();
        }
      }

      const res = await fetch("https://" + fsHost + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/users/" + user.uid + "/chats", {
        headers: { "Authorization": "Bearer " + token }
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.documents && data.documents.length) {
        const cloudSessions = data.documents.map(function (doc) {
          try { return JSON.parse(doc.fields?.json?.stringValue || "null"); } catch (e) { return null; }
        }).filter(Boolean).sort(function (a, b) { return Number(b.id) - Number(a.id); });
        if (cloudSessions.length) {
          sessions = cloudSessions;
          currentId = sessions.at(0).id;
          localStorage.setItem("yaza_sessions", JSON.stringify(sessions));
          renderSidebar();
          renderChat();
        }
      }
    } catch (e) {}
  }

  function applyAuthUser(user) {
    currentUser = user;
    if (!user) {
      localStorage.removeItem("yaza_fb_user");
      authScreen.style.display = "flex";
      return;
    }
    if (!user.tokenExpiresAt) {
      user.tokenExpiresAt = Date.now() + 3300000;
    }
    localStorage.setItem("yaza_fb_user", JSON.stringify(user));
    authScreen.style.display = "none";
    authError.textContent = "";
    userLabel.textContent = user.email || "Signed in";
    evaluatePlanStatus();
    loadCloudData(user);
  }

  applyAuthUser(currentUser);
  toggleAuthMode.onclick = function () {
    isSignUpMode = !isSignUpMode;
    emailSubmitBtn.textContent = isSignUpMode ? "Create Account" : "Sign In";
    toggleAuthMode.innerHTML = isSignUpMode ? "Already have an account? <span>Sign in</span>" : "Don't have an account? <span>Create one</span>";
    authError.textContent = "";
  };

  googleLoginBtn.onclick = function () {
    authError.textContent = "Use Email & Password below to sign in or create an account instantly.";
  };

  emailAuthForm.onsubmit = async function (e) {
    e.preventDefault();
    authError.textContent = "Connecting...";
    emailSubmitBtn.disabled = true;
    const email = authEmail.value.trim();
    const password = authPass.value;
    const endpoint = isSignUpMode ? "accounts:signUp" : "accounts:signInWithPassword";
    try {
      let res = await fetch("https://" + idHost + "/v1/" + endpoint + "?key=" + FIREBASE_API_KEY, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, password: password, returnSecureToken: true })
      });
      let data = await res.json();
      if (!res.ok && !isSignUpMode && data.error?.message === "INVALID_LOGIN_CREDENTIALS") {
        res = await fetch("https://" + idHost + "/v1/accounts:signUp?key=" + FIREBASE_API_KEY, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email, password: password, returnSecureToken: true })
        });
        data = await res.json();
      }
      if (!res.ok) {
        const msg = data.error?.message || "Authentication failed";
        throw new Error(msg === "EMAIL_EXISTS" ? "Wrong password for this existing email." : msg);
      }
      applyAuthUser({
        uid: data.localId,
        email: data.email,
        idToken: data.idToken,
        refreshToken: data.refreshToken,
        tokenExpiresAt: Date.now() + (Number(data.expiresIn || 3600) * 1000)
      });
    } catch (err) {
      authError.textContent = err.message;
    } finally {
      emailSubmitBtn.disabled = false;
    }
  };

  logoutBtn.onclick = function () { applyAuthUser(null); };

  function setSidebarOpen(open) {
    sidebar.classList.toggle("open", open);
    sidebarBackdrop.classList.toggle("open", open);
  }
  menuToggle.onclick = function () { setSidebarOpen(!sidebar.classList.contains("open")); };
  sidebarBackdrop.onclick = function () { setSidebarOpen(false); };
  closeSidebarBtn.onclick = function () { setSidebarOpen(false); };
  document.addEventListener("click", function (e) {
    if (!chatMenu.contains(e.target) && !e.target.classList.contains("dots-btn")) chatMenu.classList.remove("open");
  });

  openMemoryBtn.onclick = function () {
    setSidebarOpen(false);
    memNotesInput.value = userMemoryNotes;
    memModal.classList.add("open");
  };
  closeMemBtn.onclick = function () { memModal.classList.remove("open"); };
  saveMemBtn.onclick = function () {
    userMemoryNotes = memNotesInput.value.trim();
    localStorage.setItem("yaza_user_memory", userMemoryNotes);
    memModal.classList.remove("open");
  };

  function openUpgradeModal() {
    setSidebarOpen(false);
    payStatusMsg.textContent = "";
    payModal.classList.add("open");
  }

  currentPlanBadge.onclick = openUpgradeModal;
  if (openUpgradeBtn) openUpgradeBtn.onclick = openUpgradeModal;
  closePayBtn.onclick = function () { payModal.classList.remove("open"); };

  billMonthlyBtn.onclick = function () {
    billingCycle = "monthly";
    billMonthlyBtn.classList.add("active");
    billYearlyBtn.classList.remove("active");
    proPrice.innerHTML = "MWK 7,000 <span>/ mo ($4)</span>";
    premierPrice.innerHTML = "MWK 15,000 <span>/ mo ($9)</span>";
    renderPaymentInstructions();
  };

  billYearlyBtn.onclick = function () {
    billingCycle = "yearly";
    billYearlyBtn.classList.add("active");
    billMonthlyBtn.classList.remove("active");
    proPrice.innerHTML = "MWK 70,000 <span>/ yr ($40)</span>";
    premierPrice.innerHTML = "MWK 150,000 <span>/ yr ($90)</span>";
    renderPaymentInstructions();
  };

  selectProBtn.onclick = function () {
    selectedPlan = "Pro";
    checkoutSection.style.display = "flex";
    payStatusMsg.textContent = "";
    renderPaymentInstructions();
  };

  selectPremierBtn.onclick = function () {
    selectedPlan = "Premier";
    checkoutSection.style.display = "flex";
    payStatusMsg.textContent = "";
    renderPaymentInstructions();
  };

  stripePayBtn.onclick = async function () {
    payStatusMsg.textContent = "Connecting to Stripe checkout...";
    try {
      const token = await getValidIdToken();
      const res = await fetch("/.netlify/functions/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
        body: JSON.stringify({ action: "create_checkout", plan: selectedPlan, cycle: billingCycle, email: currentUser ? currentUser.email : "" })
      });
      const data = await res.json();
      if (data.checkoutUrl) {
        window.open(data.checkoutUrl, "_blank");
      } else {
        payStatusMsg.textContent = data.message || "Stripe coming soon. Use Airtel Money or TNM Mpamba above.";
      }
    } catch (e) {
      payStatusMsg.textContent = "Stripe unavailable right now. Use Airtel Money or TNM Mpamba above.";
    }
  };
  function compressProofScreenshot(file) {
    return new Promise(function (resolve) {
      if (!file) { resolve(""); return; }
      const r = new FileReader();
      r.onload = function () {
        const img = new Image();
        img.onload = function () {
          const maxSide = 720;
          let w = img.width;
          let h = img.height;
          if (w > maxSide || h > maxSide) {
            if (w > h) { h = Math.round(h * maxSide / w); w = maxSide; }
            else { w = Math.round(w * maxSide / h); h = maxSide; }
          }
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL("image/jpeg", 0.72));
        };
        img.onerror = function () { resolve(""); };
        img.src = r.result;
      };
      r.onerror = function () { resolve(""); };
      r.readAsDataURL(file);
    });
  }

  confirmLocalPayBtn.onclick = async function () {
    const payerPhone = (document.getElementById("localPayerPhone").value || "").trim();
    const rawRef = (document.getElementById("localTxRef").value || "").trim();
    const provider = document.getElementById("localProvider").value;
    const proofFile = document.getElementById("localProofImg").files && document.getElementById("localProofImg").files[0];

    if (!/^[0-9+\s-]{7,16}$/.test(payerPhone)) {
      payStatusMsg.textContent = "Please enter the valid phone number used to send the money.";
      return;
    }
    if (!/^[A-Za-z0-9._-]{5,40}$/.test(rawRef)) {
      payStatusMsg.textContent = "Please enter a valid Transaction ID (5–40 letters/numbers).";
      return;
    }
    if (!currentUser) return;

    const lastSubTs = Number(localStorage.getItem("yaza_last_pay_sub_ts") || "0");
    if (Date.now() - lastSubTs < 60000) {
      payStatusMsg.textContent = "Please wait 1 minute before submitting another payment proof.";
      return;
    }

    confirmLocalPayBtn.disabled = true;
    payStatusMsg.textContent = "Checking Transaction ID and submitting proof...";
    try {
      const token = await getValidIdToken(true);
      const txNormalized = rawRef.toUpperCase().replace(/[^A-Z0-9._-]/g, "");

      const lockRes = await fetch("https://" + fsHost + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/used_tx_refs?documentId=" + encodeURIComponent(txNormalized), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + token
        },
        body: JSON.stringify({
          fields: {
            uid: { stringValue: currentUser.uid },
            email: { stringValue: currentUser.email || "" },
            txRef: { stringValue: txNormalized },
            createdAt: { stringValue: new Date().toISOString() }
          }
        })
      });

      if (!lockRes.ok) {
        if (lockRes.status === 409) {
          throw new Error("This Transaction ID (" + txNormalized + ") has already been submitted and cannot be used twice.");
        }
        throw new Error("Could not verify Transaction ID right now. Please try again.");
      }

      const screenshotData = await compressProofScreenshot(proofFile);
      const amountStr = getSelectedAmountMwk();
      const payId = "pay_" + Date.now() + "_" + Math.floor(Math.random() * 10000);

      const res = await fetch("https://" + fsHost + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/pending_payments/" + payId, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + token
        },
        body: JSON.stringify({
          fields: {
            uid: { stringValue: currentUser.uid },
            email: { stringValue: currentUser.email || "" },
            plan: { stringValue: selectedPlan },
            cycle: { stringValue: billingCycle },
            amount: { stringValue: amountStr },
            provider: { stringValue: provider },
            payerPhone: { stringValue: payerPhone },
            txRef: { stringValue: txNormalized },
            screenshotData: { stringValue: screenshotData },
            status: { stringValue: "pending" },
            createdAt: { stringValue: new Date().toISOString() }
          }
        })
      });

      if (!res.ok) throw new Error("Could not save payment proof right now.");

      localStorage.setItem("yaza_last_pay_sub_ts", String(Date.now()));
      document.getElementById("localTxRef").value = "";
      document.getElementById("localProofImg").value = "";
      payModal.classList.remove("open");

      appendBubble(
        "✅ **Payment received for checking. Do not pay again. Activation after admin approval.**\n\n" +
        "- **Plan:** Yaza " + selectedPlan + " (" + billingCycle + ")\n" +
        "- **Amount:** " + amountStr + "\n" +
        "- **Network:** " + provider + "\n" +
        "- **Sender Phone:** " + payerPhone + "\n" +
        "- **Transaction ID:** " + TICK + txNormalized + TICK,
        "ai"
      );
    } catch (err) {
      payStatusMsg.textContent = err.message;
    } finally {
      confirmLocalPayBtn.disabled = false;
    }
  };

  function autoResizeInput() {
    userInput.style.height = "auto";
    userInput.style.height = Math.min(userInput.scrollHeight, 150) + "px";
  }

  userInput.addEventListener("input", autoResizeInput);

  userInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!sendBtn.disabled) {
        chatForm.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      }
    }
  });

  document.addEventListener("paste", function (e) {
    const items = (e.clipboardData && e.clipboardData.items) || [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.startsWith("image/")) {
        const blob = items[i].getAsFile();
        if (blob) {
          e.preventDefault();
          const reader = new FileReader();
          reader.onload = async function () {
            pendingImageBase64 = await shrinkImageForVision(reader.result);
            pendingFile = null;
            pendingVideoUrl = null;
            updateActiveAttachmentBadge();
          };
          reader.readAsDataURL(blob);
          return;
        }
      }
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      payModal.classList.remove("open");
      memModal.classList.remove("open");
      receiptModal.classList.remove("open");
      zoomModal.classList.remove("open");
      stopCameraStream();
      setSidebarOpen(false);
    }
  });

  menuRenameBtn.onclick = function () {
    chatMenu.classList.remove("open");
    const t = sessions.find(function (s) { return s.id === menuTargetId; });
    if (!t) return;
    const n = prompt("Rename chat:", t.title);
    if (n && n.trim()) { t.title = n.trim(); saveSessions(); }
  };

  menuDeleteBtn.onclick = function () {
    chatMenu.classList.remove("open");
    const deletedId = menuTargetId;
    sessions = sessions.filter(function (s) { return s.id !== deletedId; });
    if (currentUser && deletedId && currentUser.idToken) {
      fetch("https://" + fsHost + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/users/" + currentUser.uid + "/chats/" + deletedId, {
        method: "DELETE",
        headers: { "Authorization": "Bearer " + currentUser.idToken }
      }).catch(function () {});
    }
    if (!sessions.length) createSession();
    else if (currentId === deletedId) currentId = sessions.at(0).id;
    saveSessions();
    renderChat();
  };

  function isNearChatBottom() {
    const distanceFromBottom = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight;
    return distanceFromBottom <= 95;
  }

  function scrollChatToBottom() {
    requestAnimationFrame(function () {
      chatBox.scrollTop = chatBox.scrollHeight;
    });
  }

  function scrollToElementTop(el) {
    if (!el) return;
    requestAnimationFrame(function () {
      const boxRect = chatBox.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      chatBox.scrollTop += (elRect.top - boxRect.top) - 14;
    });
  }

  function createThreeDotsBubble() {
    const hero = chatBox.querySelector(".welcome-hero");
    if (hero) hero.remove();

    const row = document.createElement("div");
    row.className = "msg-row ai";
    const b = document.createElement("div");
    b.className = "msg";
    const inner = document.createElement("div");
    inner.innerHTML = "<div class='yaza-typing-dots' aria-label='Thinking'><span></span><span></span><span></span></div>";
    b.appendChild(inner);
    row.appendChild(b);
    chatBox.appendChild(row);
    scrollChatToBottom();
    return { row: row, bubble: inner, box: b };
  }

  function saveSessions() {
    try { localStorage.setItem("yaza_sessions", JSON.stringify(sessions)); } catch (e) {}
    if (currentUser && currentId && currentUser.idToken) {
      const active = getCurrentSession();
      if (active) {
        const safeSessionCopy = Object.assign({}, active, { activeImageBase64: null });
        fetch("https://" + fsHost + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/users/" + currentUser.uid + "/chats/" + active.id, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + currentUser.idToken },
          body: JSON.stringify({ fields: { json: { stringValue: JSON.stringify(safeSessionCopy) }, updatedAt: { integerValue: String(Date.now()) } } })
        }).catch(function () {});
      }
    }
    renderSidebar();
  }

  function createSession() {
    const id = Date.now().toString();
    sessions.unshift({
      id: id,
      title: "New Chat",
      messages: [],
      docContext: null,
      activeImageBase64: null,
      activeVideoUrl: null,
      lastJobSummary: ""
    });
    currentId = id;
    pendingFile = null;
    pendingImageBase64 = null;
    pendingVideoUrl = null;
    updateActiveAttachmentBadge();
    setSidebarOpen(false);
    saveSessions();
    renderChat();
  }

  function getCurrentSession() {
    return sessions.find(function (s) { return s.id === currentId; });
  }

  function updateActiveAttachmentBadge() {
    fileBadge.innerHTML = "";
    if (!pendingImageBase64 && !pendingFile) {
      fileBadge.style.display = "none";
      return;
    }
    fileBadge.style.display = "flex";
    const labelSpan = document.createElement("span");
    labelSpan.textContent = pendingImageBase64
      ? "📷 Picture ready to send / edit"
      : ("📎 Document ready: " + pendingFile.name);
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "action-btn";
    clearBtn.textContent = "✕";
    clearBtn.style.padding = "1px 7px";
    clearBtn.onclick = function () {
      pendingImageBase64 = null;
      pendingFile = null;
      pendingVideoUrl = null;
      fileInput.value = "";
      updateActiveAttachmentBadge();
    };
    fileBadge.appendChild(labelSpan);
    fileBadge.appendChild(clearBtn);
  }

  function renderSidebar() {
    historyList.innerHTML = "";
    sessions.forEach(function (s) {
      const item = document.createElement("div");
      item.className = "history-item" + (s.id === currentId ? " active" : "");
      const sp = document.createElement("span");
      sp.textContent = s.title;
      item.appendChild(sp);
      const d = document.createElement("button");
      d.className = "dots-btn";
      d.textContent = "⋮";
      d.onclick = function (e) {
        e.stopPropagation();
        menuTargetId = s.id;
        const r = d.getBoundingClientRect();
        chatMenu.style.top = (r.bottom + 4) + "px";
        chatMenu.style.left = Math.min(r.left, window.innerWidth - 140) + "px";
        chatMenu.classList.add("open");
      };
      item.appendChild(d);
      item.onclick = function () {
        currentId = s.id;
        pendingFile = null;
        pendingImageBase64 = null;
        pendingVideoUrl = null;
        updateActiveAttachmentBadge();
        setSidebarOpen(false);
        renderSidebar();
        renderChat();
      };
      historyList.appendChild(item);
    });
  }

  async function saveFeedbackToFirestore(messageText, rating) {
    try {
      if (!currentUser || !currentUser.idToken) return;
      const token = await getValidIdToken(true);
      const docId = "fb_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
      await fetch("https://" + fsHost + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/feedback/" + docId, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + token
        },
        body: JSON.stringify({
          fields: {
            email: { stringValue: currentUser.email || "unknown" },
            messageText: { stringValue: String(messageText || "").slice(0, 1000) },
            rating: { stringValue: rating },
            time: { stringValue: new Date().toISOString() }
          }
        })
      });
    } catch (e) {}
  }

  function createMetaFeedbackBar(msgKey, textToCopyOrShare) {
    const bar = document.createElement("div");
    bar.className = "meta-bar";

    const likeBtn = document.createElement("button");
    likeBtn.type = "button";
    likeBtn.className = "meta-icon-btn";
    likeBtn.title = "Good response";
    likeBtn.textContent = "👍";

    const dislikeBtn = document.createElement("button");
    dislikeBtn.type = "button";
    dislikeBtn.className = "meta-icon-btn";
    dislikeBtn.title = "Bad response";
    dislikeBtn.textContent = "👎";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "meta-icon-btn";
    copyBtn.title = "Copy response";
    copyBtn.textContent = "📋";

    const shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.className = "meta-icon-btn";
    shareBtn.title = "Share response";
    shareBtn.textContent = "🔗";

    const statusTxt = document.createElement("span");
    statusTxt.className = "meta-feedback-txt";

    function syncVisualState(val) {
      likeBtn.classList.toggle("liked", val === "like");
      dislikeBtn.classList.toggle("disliked", val === "dislike");
      if (val === "like") statusTxt.textContent = "Thanks for your feedback";
      else if (val === "dislike") statusTxt.textContent = "Thanks, we will improve";
      else statusTxt.textContent = "";
    }

    syncVisualState(feedbackMap[msgKey] || "");

    likeBtn.onclick = function () {
      const next = feedbackMap[msgKey] === "like" ? "" : "like";
      if (next) feedbackMap[msgKey] = next;
      else delete feedbackMap[msgKey];
      localStorage.setItem("yaza_feedback_map", JSON.stringify(feedbackMap));
      syncVisualState(next);
      if (next) saveFeedbackToFirestore(textToCopyOrShare, "like");
    };

    dislikeBtn.onclick = function () {
      const next = feedbackMap[msgKey] === "dislike" ? "" : "dislike";
      if (next) feedbackMap[msgKey] = next;
      else delete feedbackMap[msgKey];
      localStorage.setItem("yaza_feedback_map", JSON.stringify(feedbackMap));
      syncVisualState(next);
      if (next) saveFeedbackToFirestore(textToCopyOrShare, "dislike");
    };

    copyBtn.onclick = function () {
      navigator.clipboard.writeText(textToCopyOrShare);
      statusTxt.textContent = "Copied!";
      setTimeout(function () { syncVisualState(feedbackMap[msgKey] || ""); }, 1500);
    };

    shareBtn.onclick = async function () {
      if (navigator.share) {
        try {
          await navigator.share({ title: "Yaza AI", text: textToCopyOrShare });
          return;
        } catch (e) {}
      }
      navigator.clipboard.writeText(textToCopyOrShare);
      statusTxt.textContent = "Copied to share!";
      setTimeout(function () { syncVisualState(feedbackMap[msgKey] || ""); }, 1500);
    };

    bar.appendChild(likeBtn);
    bar.appendChild(dislikeBtn);
    bar.appendChild(copyBtn);
    bar.appendChild(shareBtn);
    bar.appendChild(statusTxt);
    return bar;
  }

  function formatInlineTicks(str) {
    const parts = str.split(TICK);
    if (parts.length < 3) return str;
    let res = "";
    for (let i = 0; i < parts.length; i++) {
      if (i % 2 === 1 && i < parts.length - 1) res += "<code>" + parts.at(i) + "</code>";
      else res += parts.at(i);
    }
    return res;
  }

  function safeHttpUrl(url) {
    const raw = String(url || "").trim();
    if (/^https?:\/\/[^\s"'<>]+$/i.test(raw)) return raw;
    return "";
  }

  function renderSimpleMarkdown(el, md) {
    const strippedMd = String(md || "")
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, "$1")
      .replace(/\[([^\]]+\.(?:docx?|pdf|xlsx?|txt))\]\(\s*(?:\/file\/|sandbox:|https?:\/\/example)[^)]+\)/gi, "**$1**");
    const out = [];
    let inCode = false;
    let inList = false;
    let rows = [];

    const inl = function (s) {
      const esc = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const withLinks = esc.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (_, label, href) {
        const cleanHref = href.replace(/&amp;/g, "&");
        if (!safeHttpUrl(cleanHref)) return label;
        return "<a href=\"" + cleanHref.replace(/"/g, "&quot;") + "\" target=\"_blank\" rel=\"noopener noreferrer\" style=\"color:#a78bfa;text-decoration:underline;\">" + label + "</a>";
      });
      return formatInlineTicks(withLinks)
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");
    };
    const fList = function () { if (inList) { out.push("</ul>"); inList = false; } };
    const fTbl = function () {
      if (rows.length) {
        let t = "<div class='table-wrap'><table><thead><tr>" + rows.at(0).map(function (h) { return "<th>" + inl(h) + "</th>"; }).join("") + "</tr></thead><tbody>";
        for (let r = 1; r < rows.length; r++) t += "<tr>" + rows.at(r).map(function (c) { return "<td>" + inl(c) + "</td>"; }).join("") + "</tr>";
        out.push(t + "</tbody></table></div>");
        rows = [];
      }
    };

    strippedMd.split("\n").forEach(function (line) {
      const tm = line.trim();
      if (tm.startsWith(FENCE)) {
        fList(); fTbl();
        if (!inCode) {
          const lang = tm.slice(3).trim();
          out.push(lang ? "<pre><code class=\"language-" + lang + "\">" : "<pre><code>");
        } else {
          out.push("</code></pre>");
        }
        inCode = !inCode;
        return;
      }
      if (inCode) { out.push(line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "\n"); return; }
      if (tm === "---" || tm === "***") { fList(); fTbl(); out.push("<hr/>"); return; }
      if (tm.startsWith("|") && tm.endsWith("|")) {
        fList();
        if (tm.includes("---")) return;
        const cells = tm.split("|");
        if (cells.at(0) === "") cells.shift();
        if (cells.at(-1) === "") cells.pop();
        rows.push(cells.map(function (c) { return c.trim(); }));
        return;
      } else fTbl();
      const hm = line.match(/^(#{1,4})\s+(.*)/);
      if (hm) { fList(); const l = hm.at(1).length; out.push("<h" + l + ">" + inl(hm.at(2)) + "</h" + l + ">"); return; }
      const lm = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/);
      if (lm) { if (!inList) { out.push("<ul>"); inList = true; } out.push("<li>" + inl(lm.at(1)) + "</li>"); return; } else fList();
      if (!tm) { out.push("<br/>"); return; }
      out.push("<p>" + inl(line) + "</p>");
    });
    fList();
    fTbl();
    if (inCode) out.push("</code></pre>");
    el.innerHTML = out.join("");

    el.querySelectorAll("pre").forEach(function (preEl) {
      const codeEl = preEl.querySelector("code");
      if (!codeEl) return;
      const bar = document.createElement("div");
      bar.style.cssText = "display:flex;justify-content:flex-end;gap:6px;margin-bottom:6px;";
      const copyCodeBtn = document.createElement("button");
      copyCodeBtn.type = "button";
      copyCodeBtn.textContent = "Copy";
      copyCodeBtn.style.cssText = "font-size:11px;padding:3px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;cursor:pointer;";
      copyCodeBtn.onclick = function () {
        navigator.clipboard.writeText(codeEl.textContent);
        copyCodeBtn.textContent = "Copied!";
        setTimeout(function () { copyCodeBtn.textContent = "Copy"; }, 1400);
      };
      bar.appendChild(copyCodeBtn);

      if (/language-(html|svg|xml|javascript|js)/i.test(codeEl.className) && previewPane && previewFrame) {
        const runBtn = document.createElement("button");
        runBtn.type = "button";
        runBtn.textContent = "▶ Run";
        runBtn.style.cssText = "font-size:11px;padding:3px 8px;border-radius:6px;border:none;background:#7c3aed;color:#fff;cursor:pointer;";
        runBtn.onclick = function () {
          previewPane.classList.add("open");
          if (previewTitle) previewTitle.textContent = "Live Preview";
          const rawCode = codeEl.textContent;
          if (/language-(javascript|js)/i.test(codeEl.className)) {
            previewFrame.srcdoc = "<!doctype html><html><body style='background:#0f172a;color:#e2e8f0;font-family:monospace;padding:12px;'><pre id='out'></pre><script>const o=document.getElementById('out');console.log=(...a)=>{o.textContent+=a.join(' ')+'\\n';};try{" + rawCode + "}catch(e){o.textContent+='Error: '+e.message;}<\/script></body></html>";
          } else {
            previewFrame.srcdoc = rawCode;
          }
        };
        bar.appendChild(runBtn);
      }
      preEl.insertBefore(bar, codeEl);
    });
  }

  function appendBubble(text, who, scroll, imgUrl, msgKey, vidUrl) {
    if (scroll === undefined) scroll = true;
    const hero = chatBox.querySelector(".welcome-hero");
    if (hero) hero.remove();

    const row = document.createElement("div");
    row.className = "msg-row " + (who === "user" ? "user" : "ai");
    const b = document.createElement("div");
    b.className = "msg";

    if (imgUrl) {
      const im = document.createElement("img");
      im.src = imgUrl;
      im.className = "zoomable-chat-img";
      im.title = "Click to zoom";
      im.style.cssText = "max-width:240px;border-radius:10px;display:block;margin-bottom:8px;";
      im.onclick = function () { openImageZoom(imgUrl); };
      b.appendChild(im);
    }
    if (vidUrl) {
      const vd = document.createElement("video");
      vd.src = vidUrl;
      vd.controls = true;
      vd.playsInline = true;
      vd.style.cssText = "max-width:280px;border-radius:10px;display:block;margin-bottom:8px;";
      b.appendChild(vd);
    }

    const txtWrap = document.createElement("div");
    if (who === "user") {
      txtWrap.textContent = text;
    } else {
      renderSimpleMarkdown(txtWrap, text);
    }
    b.appendChild(txtWrap);
    row.appendChild(b);

    if (who !== "user" && msgKey) {
      row.appendChild(createMetaFeedbackBar(msgKey, text));
    }

    chatBox.appendChild(row);
    if (scroll) {
      if (who === "user") scrollChatToBottom();
      else scrollToElementTop(row);
    }
    return { row: row, bubble: txtWrap };
  }

  function appendImageBubble(promptText, imageUrl, scroll, msgKey, beforeImageUrl) {
    if (scroll === undefined) scroll = true;
    const hero = chatBox.querySelector(".welcome-hero");
    if (hero) hero.remove();

    const row = document.createElement("div");
    row.className = "msg-row ai";
    const b = document.createElement("div");
    b.className = "msg";

    if (beforeImageUrl) {
      const grid = document.createElement("div");
      grid.className = "before-after-grid";
      const origCard = document.createElement("div");
      origCard.className = "before-after-card";
      const origLabel = document.createElement("span");
      origLabel.textContent = "Original (Click to zoom)";
      const origEl = document.createElement("img");
      origEl.className = "ba-orig";
      origEl.src = beforeImageUrl;
      origEl.alt = "Original";
      origEl.onclick = function () { openImageZoom(beforeImageUrl); };
      origCard.appendChild(origLabel);
      origCard.appendChild(origEl);

      const editCard = document.createElement("div");
      editCard.className = "before-after-card";
      const editLabel = document.createElement("span");
      editLabel.textContent = "Edited (Click to zoom)";
      const editEl = document.createElement("img");
      editEl.className = "ba-edit";
      editEl.src = imageUrl;
      editEl.alt = "Edited";
      editEl.onclick = function () { openImageZoom(imageUrl); };
      editCard.appendChild(editLabel);
      editCard.appendChild(editEl);

      grid.appendChild(origCard);
      grid.appendChild(editCard);
      b.appendChild(grid);
    } else {
      const im = document.createElement("img");
      im.src = imageUrl;
      im.alt = promptText || "Generated Image";
      im.title = "Click to zoom";
      im.className = "zoomable-chat-img";
      im.style.cssText = "max-width:100%;width:340px;border-radius:12px;display:block;margin-bottom:8px;";
      im.onclick = function () { openImageZoom(imageUrl); };
      b.appendChild(im);
    }

    const dlBtn = document.createElement("a");
    dlBtn.href = imageUrl;
    dlBtn.download = (beforeImageUrl ? "Yaza_AI_Edited_" : "Yaza_AI_") + Date.now() + ".png";
    dlBtn.className = "img-dl-btn";
    dlBtn.textContent = "⬇ Download Picture";
    b.appendChild(dlBtn);

    const zoomBtn = document.createElement("button");
    zoomBtn.type = "button";
    zoomBtn.className = "action-btn";
    zoomBtn.textContent = "🔍 Zoom";
    zoomBtn.onclick = function () { openImageZoom(imageUrl); };
    b.appendChild(zoomBtn);

    row.appendChild(b);
    if (msgKey) {
      row.appendChild(createMetaFeedbackBar(msgKey, (beforeImageUrl ? "Edited Picture: " : "Generated Picture: ") + promptText));
    }
    chatBox.appendChild(row);
    if (scroll) scrollToElementTop(row);
  }
  function renderChat() {
    const s = getCurrentSession();
    chatBox.innerHTML = "";
    if (!s || !s.messages.length) {
      const hero = document.createElement("div");
      hero.className = "welcome-hero";
      hero.innerHTML = "<h1>Welcome to Yaza AI</h1><p>Ask anything, upload & edit Word or PDF documents, edit or generate pictures, search live web info, or chat in English, Chichewa, Chitumbuka, and Chiyao.</p>";
      chatBox.appendChild(hero);
      return;
    }
    s.messages.forEach(function (m, idx) {
      const mKey = s.id + "_" + idx;
      if (Array.isArray(m.searchImages) && m.searchImages.length) {
        appendImageSearchGrid(m.searchQuery || m.content, m.searchImages, false, mKey);
      } else if (m.imageUrl) {
        appendImageBubble(m.content, m.imageUrl, false, mKey, m.beforeImageUrl || null);
      } else {
        appendBubble(m.content, m.role === "user" ? "user" : "ai", false, null, m.role === "assistant" ? mKey : null);
      }
    });
    scrollChatToBottom();
  }

  function shrinkImageForVision(dataUrl) {
    return new Promise(function (resolve) {
      const img = new Image();
      img.onload = function () {
        const maxSide = 1024;
        let w = img.width;
        let h = img.height;
        if (w > maxSide || h > maxSide) {
          if (w > h) { h = Math.round(h * maxSide / w); w = maxSide; }
          else { w = Math.round(w * maxSide / h); h = maxSide; }
        }
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = function () { resolve(dataUrl); };
      img.src = dataUrl;
    });
  }

  function extractVideoFrame(videoSrc) {
    return new Promise(function (resolve) {
      const v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.src = videoSrc;
      v.onloadeddata = function () { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); };
      v.onseeked = function () {
        const c = document.createElement("canvas");
        c.width = Math.min(v.videoWidth || 640, 1024);
        c.height = Math.min(v.videoHeight || 480, 1024);
        c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      v.onerror = function () { resolve(null); };
    });
  }

  function stopCameraStream() {
    if (mediaRecorder && mediaRecorder.state === "recording") { try { mediaRecorder.stop(); } catch (e) {} }
    if (camStream) { camStream.getTracks().forEach(function (tr) { tr.stop(); }); camStream = null; }
    if (recVidBtn) recVidBtn.textContent = "🎥 Record Video";
    camModal.classList.remove("open");
  }

  async function startCameraWithFacing(mode) {
    if (camStream) { camStream.getTracks().forEach(function (tr) { tr.stop(); }); camStream = null; }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: mode } }, audio: true });
    } catch (e) {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: mode } }, audio: false });
    }
    camVideo.muted = true;
    camVideo.style.transform = mode === "user" ? "scaleX(-1)" : "none";
    camVideo.srcObject = camStream;
    camModal.classList.add("open");
  }

  camBtn.onclick = async function () {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try { await startCameraWithFacing(camFacingMode); return; } catch (e) {}
    }
    camInput.click();
  };

  if (flipCamBtn) {
    flipCamBtn.onclick = async function () {
      if (mediaRecorder && mediaRecorder.state === "recording") return;
      camFacingMode = camFacingMode === "user" ? "environment" : "user";
      try { await startCameraWithFacing(camFacingMode); } catch (e) {}
    };
  }

  closeCamBtn.onclick = stopCameraStream;

  snapBtn.onclick = function () {
    const c = document.createElement("canvas");
    c.width = Math.min(camVideo.videoWidth || 1024, 1024);
    c.height = Math.min(camVideo.videoHeight || 720, 1024);
    const ctx = c.getContext("2d");
    if (camFacingMode === "user") { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(camVideo, 0, 0, c.width, c.height);
    stopCameraStream();
    pendingImageBase64 = c.toDataURL("image/jpeg", 0.85);
    pendingVideoUrl = null;
    pendingFile = null;
    updateActiveAttachmentBadge();
  };

  if (recVidBtn) {
    recVidBtn.onclick = function () {
      if (!camStream) return;
      if (mediaRecorder && mediaRecorder.state === "recording") { mediaRecorder.stop(); return; }
      recordedChunks = [];
      try { mediaRecorder = new MediaRecorder(camStream); } catch (e) {
        fileBadge.style.display = "flex";
        fileBadge.textContent = "⚠️ Video recording not supported on this browser.";
        return;
      }
      mediaRecorder.ondataavailable = function (ev) { if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data); };
      mediaRecorder.onstop = async function () {
        const blob = new Blob(recordedChunks, { type: "video/webm" });
        const vidUrl = URL.createObjectURL(blob);
        const frameImg = await extractVideoFrame(vidUrl);
        stopCameraStream();
        pendingVideoUrl = vidUrl;
        pendingImageBase64 = frameImg;
        pendingFile = null;
        fileBadge.style.display = "flex";
        fileBadge.textContent = "🎥 Ready: Recorded Video (" + Math.max(1, Math.round(blob.size / 1024)) + " KB)";
      };
      mediaRecorder.start();
      recVidBtn.textContent = "⏹ Stop Recording";
    };
  }

  camInput.onchange = function (e) {
    const file = e.target.files && e.target.files.item(0);
    if (!file) return;
    const r = new FileReader();
    r.onload = async function () {
      pendingImageBase64 = await shrinkImageForVision(r.result);
      pendingVideoUrl = null;
      pendingFile = null;
      updateActiveAttachmentBadge();
    };
    r.readAsDataURL(file);
  };

  async function extractDocxFromBuffer(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    const decoder = new TextDecoder("utf-8", { fatal: false });
    let offset = 0;

    while (offset + 30 <= bytes.length) {
      if (view.getUint32(offset, true) !== 0x04034b50) break;
      const compression = view.getUint16(offset + 8, true);
      const compSize = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const fileName = decoder.decode(bytes.subarray(offset + 30, offset + 30 + nameLen));
      const dataStart = offset + 30 + nameLen + extraLen;
      const dataEnd = dataStart + compSize;
      if (dataEnd > bytes.length) break;

      if (fileName === "word/document.xml") {
        let xmlText = "";
        if (compression === 0) {
          xmlText = decoder.decode(bytes.subarray(dataStart, dataEnd));
        } else if (compression === 8 && typeof DecompressionStream !== "undefined") {
          const ds = new DecompressionStream("deflate-raw");
          const writer = ds.writable.getWriter();
          writer.write(bytes.subarray(dataStart, dataEnd));
          writer.close();
          xmlText = await new Response(ds.readable).text();
        }
        if (xmlText) {
          const parser = new DOMParser();
          const xmlDoc = parser.parseFromString(xmlText, "application/xml");
          const bodyEl = xmlDoc.getElementsByTagName("w:body")[0];
          if (bodyEl) {
            const lines = [];
            Array.from(bodyEl.childNodes).forEach(function (node) {
              if (node.nodeName === "w:p") {
                const styleEl = node.getElementsByTagName("w:pStyle")[0];
                const styleVal = styleEl ? (styleEl.getAttribute("w:val") || "") : "";
                const texts = Array.from(node.getElementsByTagName("w:t")).map(function (t) { return t.textContent; }).join("");
                if (texts.trim()) {
                  if (/Heading1|Title/i.test(styleVal)) lines.push("# " + texts.trim());
                  else if (/Heading2/i.test(styleVal)) lines.push("## " + texts.trim());
                  else if (/Heading3/i.test(styleVal)) lines.push("### " + texts.trim());
                  else lines.push(texts.trim());
                }
              } else if (node.nodeName === "w:tbl") {
                const trs = Array.from(node.getElementsByTagName("w:tr"));
                trs.forEach(function (tr, rIdx) {
                  const tcs = Array.from(tr.getElementsByTagName("w:tc")).map(function (tc) {
                    return Array.from(tc.getElementsByTagName("w:t")).map(function (t) { return t.textContent; }).join("").replace(/\s+/g, " ").trim() || " ";
                  });
                  if (tcs.length) {
                    lines.push("| " + tcs.join(" | ") + " |");
                    if (rIdx === 0) lines.push("| " + tcs.map(function () { return "---"; }).join(" | ") + " |");
                  }
                });
              }
            });
            return lines.join("\n\n");
          }
        }
      }
      offset = dataEnd;
    }
    return "";
  }

  async function extractPdfFromBuffer(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const latin = new TextDecoder("latin1").decode(bytes);
    const extracted = [];
    const streamRx = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let m;

    while ((m = streamRx.exec(latin)) !== null) {
      const rawChunk = m[1];
      let decodedStr = rawChunk;
      if (typeof DecompressionStream !== "undefined") {
        try {
          const chunkBytes = new Uint8Array(rawChunk.length);
          for (let i = 0; i < rawChunk.length; i++) chunkBytes[i] = rawChunk.charCodeAt(i) & 0xff;
          const ds = new DecompressionStream("deflate");
          const w = ds.writable.getWriter();
          w.write(chunkBytes);
          w.close();
          decodedStr = await new Response(ds.readable).text();
        } catch (e) { decodedStr = rawChunk; }
      }
      const tjMatches = decodedStr.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g) || [];
      tjMatches.forEach(function (item) {
        const inner = item.replace(/^\(/, "").replace(/\)\s*Tj$/, "").replace(/\\([()\\])/g, "$1");
        if (inner.trim()) extracted.push(inner);
      });
      const tjArrMatches = decodedStr.match(/\[([\s\S]*?)\]\s*TJ/g) || [];
      tjArrMatches.forEach(function (arr) {
        const parts = arr.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g) || [];
        const joined = parts.map(function (p) { return p.slice(1, -1).replace(/\\([()\\])/g, "$1"); }).join("");
        if (joined.trim()) extracted.push(joined);
      });
    }
    return extracted.join(" ").replace(/\s+/g, " ").trim();
  }

  attachBtn.onclick = function () { fileInput.click(); };
  fileInput.onchange = async function (e) {
    const file = e.target.files && e.target.files.item(0);
    if (!file) return;
    fileBadge.style.display = "flex";
    fileBadge.textContent = "📎 Reading " + file.name + "...";
    if (file.type && file.type.startsWith("image/")) {
      const r = new FileReader();
      r.onload = async function () {
        pendingImageBase64 = await shrinkImageForVision(r.result);
        pendingVideoUrl = null;
        pendingFile = null;
        updateActiveAttachmentBadge();
      };
      r.readAsDataURL(file);
    } else if (file.type && file.type.startsWith("video/")) {
      const vidUrl = URL.createObjectURL(file);
      const frameImg = await extractVideoFrame(vidUrl);
      pendingVideoUrl = vidUrl;
      pendingImageBase64 = frameImg;
      pendingFile = null;
      fileBadge.textContent = "🎥 Ready: " + file.name;
    } else {
      const lowerName = file.name.toLowerCase();
      let extractedText = "";
      let extType = "txt";
      try {
        if (lowerName.endsWith(".docx")) { extType = "docx"; extractedText = await extractDocxFromBuffer(await file.arrayBuffer()); }
        else if (lowerName.endsWith(".pdf")) { extType = "pdf"; extractedText = await extractPdfFromBuffer(await file.arrayBuffer()); }
        else { extractedText = await file.text(); }
      } catch (err) {}

      pendingFile = {
        name: file.name,
        ext: extType,
        content: extractedText || "[Could not extract readable text from " + file.name + "]"
      };
      pendingImageBase64 = null;
      pendingVideoUrl = null;
      updateActiveAttachmentBadge();
    }
  };

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    const rec = new SR();
    rec.lang = "en-US";
    micBtn.onclick = function () { micBtn.classList.add("recording"); try { rec.start(); } catch (e) {} };
    rec.onresult = function (e) { userInput.value = e.results.item(0).item(0).transcript; autoResizeInput(); micBtn.classList.remove("recording"); };
    rec.onerror = function () { micBtn.classList.remove("recording"); };
    rec.onend = function () { micBtn.classList.remove("recording"); };
  }

  closePreviewBtn.onclick = function () { previewPane.classList.remove("open"); };

  function createRealDocxBlob(title, bodyMarkdown, instInfo) {
    const encoder = new TextEncoder();
    function escXml(s) {
      return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
    }
    const blocks = parseMarkdownBlocks(bodyMarkdown);
    const bodyXmlParts = [];

    if (instInfo && instInfo.name) {
      bodyXmlParts.push("<w:p><w:pPr><w:jc w:val=\"center\"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val=\"28\"/></w:rPr><w:t>" + escXml(instInfo.name) + "</w:t></w:r></w:p>");
    }
    if (title) {
      bodyXmlParts.push("<w:p><w:pPr><w:jc w:val=\"center\"/><w:spacing w:after=\"200\"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val=\"32\"/></w:rPr><w:t>" + escXml(title) + "</w:t></w:r></w:p>");
    }

    blocks.forEach(function (b, idx) {
      if (b.type === "space") { bodyXmlParts.push("<w:p/>"); return; }
      if (b.type === "rule") { bodyXmlParts.push("<w:p><w:pPr><w:pBdr><w:bottom w:val=\"single\" w:sz=\"6\" w:space=\"1\" w:color=\"888888\"/></w:pBdr></w:pPr></w:p>"); return; }
      if (b.type === "heading") {
        const sz = b.level === 1 ? "28" : (b.level === 2 ? "24" : "22");
        bodyXmlParts.push("<w:p><w:pPr><w:spacing w:before=\"160\" w:after=\"80\"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val=\"" + sz + "\"/></w:rPr><w:t>" + escXml(b.text) + "</w:t></w:r></w:p>");
        return;
      }
      if (b.type === "table") {
        const allRows = b.head.concat(b.body);
        const trsXml = allRows.map(function (rowCells, rIdx) {
          const tcsXml = rowCells.map(function (cellTxt) {
            const boldTag = rIdx === 0 ? "<w:rPr><w:b/></w:rPr>" : "";
            return "<w:tc><w:tcPr><w:tcBorders><w:top w:val=\"single\" w:sz=\"4\" w:color=\"999999\"/><w:bottom w:val=\"single\" w:sz=\"4\" w:color=\"999999\"/><w:left w:val=\"single\" w:sz=\"4\" w:color=\"999999\"/><w:right w:val=\"single\" w:sz=\"4\" w:color=\"999999\"/></w:tcBorders></w:tcPr><w:p><w:r>" + boldTag + "<w:t xml:space=\"preserve\">" + escXml(cellTxt) + "</w:t></w:r></w:p></w:tc>";
          }).join("");
          return "<w:tr>" + tcsXml + "</w:tr>";
        }).join("");
        bodyXmlParts.push("<w:tbl><w:tblPr><w:tblW w:w=\"9000\" w:type=\"dxa\"/></w:tblPr>" + trsXml + "</w:tbl><w:p/>");
        return;
      }
      const txt = b.text || "";
      if (!txt) return;
      if (idx === 0 && title && txt.toLowerCase() === title.toLowerCase()) return;
      bodyXmlParts.push("<w:p><w:pPr><w:spacing w:after=\"100\"/></w:pPr><w:r><w:rPr><w:sz w:val=\"22\"/></w:rPr><w:t xml:space=\"preserve\">" + escXml(txt) + "</w:t></w:r></w:p>");
    });

    const contentTypesXml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Types xmlns=\"http://openxmlformats.org\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/></Types>";
    const relsXml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://openxmlformats.org\"><Relationship Id=\"rId1\" Type=\"http://openxmlformats.org\" Target=\"word/document.xml\"/></Relationships>";
    const docXml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><w:document xmlns:w=\"http://openxmlformats.org\"><w:body>" + bodyXmlParts.join("") + "<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/><w:pgMar w:top=\"1440\" w:right=\"1440\" w:bottom=\"1440\" w:left=\"1440\"/></w:sectPr></w:body></w:document>";

    const crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[n] = c;
    }
    function crc32(u8) {
      let c = 0xffffffff;
      for (let i = 0; i < u8.length; i++) c = crcTable[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    }

    const files = [
      { name: "[Content_Types].xml", data: encoder.encode(contentTypesXml) },
      { name: "_rels/.rels", data: encoder.encode(relsXml) },
      { name: "word/document.xml", data: encoder.encode(docXml) }
    ];

    const localChunks = [];
    const centralChunks = [];
    let offset = 0;

    files.forEach(function (f) {
      const nameBytes = encoder.encode(f.name);
      const crc = crc32(f.data);
      const sz = f.data.length;

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, sz, true);
      lv.setUint32(22, sz, true);
      lv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);
      localChunks.push(lh, f.data);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, sz, true);
      cv.setUint32(24, sz, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      centralChunks.push(ch);
      offset += lh.length + sz;
    });

    const centralSize = centralChunks.reduce(function (acc, c) { return acc + c.length; }, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    return new Blob(localChunks.concat(centralChunks, [eocd]), {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
  }

  function createRealPdfBlob(title, bodyMarkdown, instInfo) {
    const blocks = parseMarkdownBlocks(bodyMarkdown);
    if (window.jspdf && window.jspdf.jsPDF) {
      const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      let y = 18;
      const margin = 16;
      const maxW = 178;

      if (instInfo && instInfo.name) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        const instLines = doc.splitTextToSize(instInfo.name, maxW);
        doc.text(instLines, 105, y, { align: "center" });
        y += instLines.length * 6 + 3;
      }
      if (title) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(15);
        const titleLines = doc.splitTextToSize(title, maxW);
        doc.text(titleLines, 105, y, { align: "center" });
        y += titleLines.length * 7 + 5;
      }

      blocks.forEach(function (b, idx) {
        if (y > 274) { doc.addPage(); y = 18; }
        if (b.type === "space") { y += 3; return; }
        if (b.type === "rule") { doc.setDrawColor(160); doc.line(margin, y, 194, y); y += 5; return; }
        if (b.type === "heading") {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(b.level === 1 ? 13 : 11.5);
          const hLines = doc.splitTextToSize(b.text || "", maxW);
          if (y + hLines.length * 6 > 276) { doc.addPage(); y = 18; }
          doc.text(hLines, margin, y);
          y += hLines.length * 5.8 + 2.5;
          return;
        }
        if (b.type === "table" && typeof doc.autoTable === "function") {
          doc.autoTable({
            head: b.head,
            body: b.body,
            startY: y,
            margin: { left: margin, right: margin },
            styles: { fontSize: 9, cellPadding: 2.5 },
            headStyles: { fillColor: [60, 60, 90], textColor: 255 }
          });
          y = (doc.lastAutoTable && doc.lastAutoTable.finalY ? doc.lastAutoTable.finalY : y + 12) + 6;
          return;
        }
        const txt = b.text || "";
        if (!txt) return;
        if (idx === 0 && title && txt.toLowerCase() === title.toLowerCase()) return;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10.5);
        const pLines = doc.splitTextToSize(txt, maxW);
        if (y + pLines.length * 5.2 > 276) { doc.addPage(); y = 18; }
        doc.text(pLines, margin, y);
        y += pLines.length * 5.2 + 2;
      });
      return doc.output("blob");
    }

    const plainLines = [];
    if (instInfo && instInfo.name) plainLines.push(instInfo.name);
    if (title) plainLines.push(title);
    blocks.forEach(function (b) { if (b.text) plainLines.push(b.text); });
    const textOps = plainLines.slice(0, 48).map(function (ln, idx) {
      const safe = ln.replace(/[()\\]/g, " ").slice(0, 88);
      return "1 0 0 1 42 " + (790 - idx * 15) + " Tm (" + safe + ") Tj";
    }).join("\n");
    const streamData = "BT /F1 11 Tf\n" + textOps + "\nET";
    const pdfStr =
      "%PDF-1.4\n" +
      "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n" +
      "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n" +
      "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n" +
      "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n" +
      "5 0 obj << /Length " + streamData.length + " >> stream\n" + streamData + "\nendstream endobj\n" +
      "xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000311 00000 n \n" +
      "trailer << /Size 6 /Root 1 0 R >>\nstartxref\n" + (365 + streamData.length) + "\n%%EOF";
    return new Blob([pdfStr], { type: "application/pdf" });
  }
  function sanitizePdfLine(line) {
    return String(line || "").replace(/<br\s*\/?>/gi, " | ").replace(/<[^>]+>/g, "").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "").trim();
  }

  function parseMarkdownBlocks(rawMd) {
    const cleanMd = String(rawMd || "").replace(new RegExp(FENCE + "[\\s\\S]*?" + FENCE, "g"), "");
    const lines = cleanMd.split("\n");
    const blocks = [];
    let tableRows = [];

    function flushTable() {
      if (tableRows.length >= 2) blocks.push({ type: "table", head: [tableRows[0]], body: tableRows.slice(1) });
      tableRows = [];
    }

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed) { flushTable(); blocks.push({ type: "space" }); continue; }
      if (/^[-*_]{3,}$/.test(trimmed)) { flushTable(); blocks.push({ type: "rule" }); continue; }
      if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
        if (/^\|[\s:-]+\|/.test(trimmed) && !/[a-zA-Z0-9]/.test(trimmed)) continue;
        const rawCells = trimmed.split("|").slice(1, -1);
        tableRows.push(rawCells.map(function (c) { return sanitizePdfLine(c).replace(/\s*\|\s*/g, "\n"); }));
        continue;
      }
      flushTable();
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)/);
      if (headingMatch) blocks.push({ type: "heading", level: headingMatch[1].length, text: sanitizePdfLine(headingMatch[2]) });
      else blocks.push({ type: "text", text: sanitizePdfLine(trimmed) });
    }
    flushTable();
    return blocks;
  }

  function extractInstitutionInfo(text) {
    const m = String(text || "").match(/\b([A-Z][A-Za-z&,\s]{3,65}\b(?:University|College|Institute|Academy|School|Ministry|Organisation|Organization))\b/);
    return m ? { name: m[1].toUpperCase() } : null;
  }

  function summarizeDocumentChanges(beforeText, afterText) {
    const beforeLines = String(beforeText || "").split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    const afterLines = String(afterText || "").split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    const beforeSet = new Set(beforeLines);
    const changes = [];
    afterLines.forEach(function (line) {
      if (!beforeSet.has(line) && changes.length < 6) {
        const cleanSnippet = line.replace(/^[#*|-\s]+/, "").slice(0, 95);
        if (cleanSnippet.length > 4) changes.push("Updated/refined: \"" + cleanSnippet + (line.length > 95 ? "..." : "") + "\"");
      }
    });
    if (!changes.length) changes.push("Preserved all original text, headings, tables, names, dates, and numbers.");
    return changes;
  }

  function extractPictureSubject(rawText) {
    let q = String(rawText || "").trim();
    q = q
      .replace(/^(please\s+)?(can\s+you\s+)?(kindly\s+)?(fetch|show|find|get|give|send|search|look\s+for|bring)\s+(me\s+)?/i, "")
      .replace(/^(a|an|the|some|real|official|actual|high\s+quality|hd)\s+/i, "")
      .replace(/^(pictures?|photos?|photographs?|images?|pics?|wallpapers?|logos?|emblems?|crests?|badges?|coat\s+of\s+arms|seals?|chithunzi)\s+(of|for|about|showing)?\s*/i, "")
      .replace(/^(a|an|the)\s+/i, "")
      .replace(/[?.!]+$/g, "")
      .trim();
    return q.slice(0, 100).trim();
  }

  function isLiveSearchQuery(text) {
    const lower = String(text || "").toLowerCase();
    return /\b(latest|today|todays|today's|news|price|prices|cost|current|currently|search|who\s+won|exchange\s+rate|score|scores|weather|update|updates|happening|right\s+now|2026)\b/i.test(lower);
  }

  function appendImageSearchGrid(queryLabel, images, scroll, msgKey) {
    if (scroll === undefined) scroll = true;
    const hero = chatBox.querySelector(".welcome-hero");
    if (hero) hero.remove();

    const row = document.createElement("div");
    row.className = "msg-row ai";
    const b = document.createElement("div");
    b.className = "msg";

    const validImages = (Array.isArray(images) ? images : []).filter(function (item) {
      return item && (safeHttpUrl(item.url) || safeHttpUrl(item.largeUrl));
    });

    if (!validImages.length) {
      const emptyTxt = document.createElement("p");
      emptyTxt.textContent = "No matching pictures found for \"" + queryLabel + "\".";
      b.appendChild(emptyTxt);
      row.appendChild(b);
      if (msgKey) row.appendChild(createMetaFeedbackBar(msgKey, emptyTxt.textContent));
      chatBox.appendChild(row);
      if (scroll) scrollToElementTop(row);
      return;
    }

    const header = document.createElement("div");
    header.style.cssText = "font-weight:700;font-size:0.88rem;color:#c4b5fd;margin-bottom:8px;";
    header.textContent = "Pictures for: " + queryLabel;
    b.appendChild(header);

    const grid = document.createElement("div");
    grid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:10px;";

    validImages.forEach(function (item) {
      const thumbUrl = safeHttpUrl(item.url) || safeHttpUrl(item.largeUrl);
      const fullUrl = safeHttpUrl(item.largeUrl) || thumbUrl;
      const pageUrl = safeHttpUrl(item.sourceUrl) || "https://pixabay.com";
      const photographerName = String(item.photographer || "Pixabay Creator");
      const altText = String(item.alt || queryLabel);

      const card = document.createElement("div");
      card.style.cssText = "background:rgba(15,23,42,0.75);border:1px solid rgba(139,92,246,0.28);border-radius:10px;overflow:hidden;display:flex;flex-direction:column;";

      const linkWrap = document.createElement("a");
      linkWrap.href = fullUrl;
      linkWrap.target = "_blank";
      linkWrap.rel = "noopener noreferrer";
      linkWrap.title = "Open full image";
      linkWrap.style.cssText = "display:block;line-height:0;";

      const img = document.createElement("img");
      img.src = thumbUrl;
      img.alt = altText;
      img.loading = "lazy";
      img.style.cssText = "width:100%;height:135px;object-fit:cover;display:block;cursor:pointer;";
      linkWrap.appendChild(img);
      card.appendChild(linkWrap);

      const credit = document.createElement("div");
      credit.style.cssText = "padding:5px 7px;font-size:11px;color:#94a3b8;line-height:1.3;";
      credit.appendChild(document.createTextNode("Photo by " + photographerName + " on "));

      const pixLink = document.createElement("a");
      pixLink.href = pageUrl;
      pixLink.target = "_blank";
      pixLink.rel = "noopener noreferrer";
      pixLink.textContent = "Pixabay";
      pixLink.style.cssText = "color:#a78bfa;text-decoration:underline;";
      credit.appendChild(pixLink);

      card.appendChild(credit);
      grid.appendChild(card);
    });

    b.appendChild(grid);
    row.appendChild(b);

    if (msgKey) {
      row.appendChild(createMetaFeedbackBar(msgKey, "Pictures for: " + queryLabel));
    }

    chatBox.appendChild(row);
    if (scroll) scrollToElementTop(row);
  }

  function classifyUserIntent(text, session, hasNewImage, hasNewFile) {
    const clean = String(text || "").trim();
    const lower = clean.toLowerCase();

    const activeImage = hasNewImage ? pendingImageBase64 : (session && session.activeImageBase64);
    const activeDoc = hasNewFile ? pendingFile : (session && session.docContext);

    const isShortFollowUp = /^(why|why\??|ok|okay|continue|go on|explain|explain that|what changed|how|elaborate|more|yes|please continue)[?.!]*$/i.test(lower);
    if (isShortFollowUp && !hasNewImage && !hasNewFile) return { mode: "CHAT", isFollowUp: true, needsLiveSearch: false };

    const editVerbs = /\b(edit|fix|improve|enhance|rewrite|revise|format|polish|correct|update|change|remove|add|replace|make\s+it|turn|brighten|colour|color|background)\b/i;
    const newArtVerbs = /\b(draw|generate|create|paint|sketch|design|render|produce)\b/i;
    const pictureKeywords = /\b(picture|pictures|photo|photos|photograph|image|images|show\s+me|fetch|logo\s+of|wallpaper|wallpapers|pic|pics|chithunzi)\b/i;
    const docNouns = /\b(document|word|docx|pdf|report|letter|cv|resume|assignment|exam\s+paper|question\s+paper|handout|essay)\b/i;
    const docCreateVerbs = /\b(create|write|draft|generate|make|prepare|design|export|send)\b/i;

    if ((hasNewImage || activeImage) && editVerbs.test(lower) && !docNouns.test(lower)) {
      if (!clean) return { mode: "CLARIFY", question: "What would you like me to change in this picture?" };
      return { mode: "EDIT_PICTURE", targetImage: activeImage, instruction: clean };
    }

    if ((hasNewFile || activeDoc) && (editVerbs.test(lower) || /\b(excellence|better|professional|grammar|spelling|proofread|page\s*\d+)\b/i.test(lower))) {
      if (!clean) return { mode: "CLARIFY", question: "How would you like me to edit " + activeDoc.name + "?" };
      const wantsPdfOut = /\b(as\s+pdf|to\s+pdf|export\s+pdf|pdf\s+format)\b/i.test(lower);
      return { mode: "DOC_EDIT", targetDoc: activeDoc, instruction: clean, outputFormat: wantsPdfOut ? "pdf" : "docx" };
    }

    if (/^(edit|fix|improve|change)\s+(it|this|that)[?.!]*$/i.test(lower) && !activeDoc && !activeImage) {
      return { mode: "CLARIFY", question: "Please attach the document or picture you would like me to edit first." };
    }

    if (lower.startsWith("/imagine ")) return { mode: "GENERATE_PICTURE", prompt: clean.slice(9).trim() };

    if (!hasNewImage && newArtVerbs.test(lower) && /\b(drawing|painting|sketch|illustration)\b/i.test(lower)) {
      const promptPart = extractPictureSubject(clean);
      if (!promptPart || promptPart.length < 2) return { mode: "CLARIFY", question: "What subject or scene would you like me to draw?" };
      return { mode: "GENERATE_PICTURE", prompt: promptPart };
    }

    if (!hasNewImage && pictureKeywords.test(lower) && !docNouns.test(lower)) {
      const subject = extractPictureSubject(clean);
      if (!subject || subject.length < 2) {
        return { mode: "CLARIFY", question: "What subject would you like pictures of?" };
      }
      return { mode: "IMAGE_SEARCH", query: subject };
    }

    if (docCreateVerbs.test(lower) && docNouns.test(lower) && /\b(word|docx|pdf|downloadable|file|a4)\b/i.test(lower)) {
      const isPdf = /\bpdf\b/i.test(lower) && !/\b(word|docx)\b/i.test(lower);
      return { mode: "DOC_CREATE", format: isPdf ? "pdf" : "docx", instInfo: extractInstitutionInfo(clean), rawRequest: clean };
    }

    return { mode: "CHAT", isFollowUp: false, needsLiveSearch: !hasNewImage && !hasNewFile && isLiveSearchQuery(clean) };
  }

  chatForm.onsubmit = async function (e) {
    e.preventDefault();
    const text = userInput.value.trim();
    const hasNewImage = Boolean(pendingImageBase64);
    const hasNewFile = Boolean(pendingFile);
    if (!text && !hasNewImage && !hasNewFile && !pendingVideoUrl) return;

    let s = getCurrentSession();
    if (!s) { createSession(); s = getCurrentSession(); }
    if (s.messages.length === 0 && text) s.title = text.slice(0, 34) + (text.length > 34 ? "..." : "");

    const route = classifyUserIntent(text, s, hasNewImage, hasNewFile);

    if (route.mode === "CLARIFY") {
      if (hasNewFile) { s.docContext = pendingFile; pendingFile = null; }
      if (hasNewImage) { s.activeImageBase64 = pendingImageBase64; }
      const userDisp = text || (hasNewFile ? "📎 " + s.docContext.name : "📷 Uploaded picture");
      appendBubble(userDisp, "user", true, hasNewImage ? pendingImageBase64 : null);
      pendingImageBase64 = null;
      updateActiveAttachmentBadge();
      s.messages.push({ role: "user", content: userDisp });

      const newIdx = s.messages.length;
      appendBubble(route.question, "ai", true, null, s.id + "_" + newIdx);
      s.messages.push({ role: "assistant", content: route.question });
      saveSessions();
      userInput.value = "";
      autoResizeInput();
      return;
    }

    if (route.mode === "IMAGE_SEARCH") {
      if (!isUnlimitedUser()) incrementUsedCount();
      appendBubble(text, "user");
      s.messages.push({ role: "user", content: text });
      saveSessions();
      userInput.value = "";
      autoResizeInput();

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        const offlineMsg = "No internet connection. Check your network.";
        const newIdx = s.messages.length;
        appendBubble(offlineMsg, "ai", true, null, s.id + "_" + newIdx);
        s.messages.push({ role: "assistant", content: offlineMsg });
        saveSessions();
        return;
      }

      sendBtn.disabled = true;
      const pending = createThreeDotsBubble();
      try {
        const res = await fetch("/.netlify/functions/image-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: route.query })
        });
        if (!res.ok) {
          pending.bubble.textContent = "Search is busy, please try again.";
          return;
        }
        const data = await res.json();
        const imgs = Array.isArray(data && data.images) ? data.images : [];
        pending.row.remove();
        const newIdx = s.messages.length;
        const mKey = s.id + "_" + newIdx;
        appendImageSearchGrid(route.query, imgs, true, mKey);
        s.lastJobSummary = "Searched pictures for \"" + route.query + "\".";
        s.messages.push({
          role: "assistant",
          content: imgs.length ? ("Pictures for: " + route.query) : ("No matching pictures found for \"" + route.query + "\"."),
          searchQuery: route.query,
          searchImages: imgs
        });
        saveSessions();
      } catch (err) {
        pending.bubble.textContent = (typeof navigator !== "undefined" && navigator.onLine === false)
          ? "No internet connection. Check your network."
          : "Search is busy, please try again.";
      } finally {
        sendBtn.disabled = false;
        userInput.focus();
      }
      return;
    }

    if (route.mode === "EDIT_PICTURE") {
      if (!isUnlimitedUser()) incrementUsedCount();
      const sourceImg = route.targetImage;
      s.activeImageBase64 = sourceImg;
      pendingImageBase64 = null;
      pendingVideoUrl = null;
      updateActiveAttachmentBadge();
      fileInput.value = "";

      appendBubble(text, "user", true, hasNewImage ? sourceImg : null);
      s.messages.push({ role: "user", content: text });
      saveSessions();
      userInput.value = "";
      autoResizeInput();
      sendBtn.disabled = true;

      const pending = createThreeDotsBubble();
      try {
        const token = await getValidIdToken();
        const res = await fetch("/.netlify/functions/image", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
          body: JSON.stringify({ mode: "IMAGE_EDIT", prompt: route.instruction, imageBase64: sourceImg })
        });
        const data = await res.json();
        if (data.imageUrl) {
          s.activeImageBase64 = data.imageUrl;
          s.lastJobSummary = "Edited the attached picture with instruction: \"" + route.instruction + "\" while preserving the subject, face, pose, and clothing.";
          pending.row.remove();
          const newIdx = s.messages.length;
          const mKey = s.id + "_" + newIdx;
          appendImageBubble(route.instruction, data.imageUrl, true, mKey, sourceImg);
          s.messages.push({ role: "assistant", content: "Edited picture: " + route.instruction, imageUrl: data.imageUrl, beforeImageUrl: sourceImg });
          saveSessions();
        } else {
          pending.bubble.textContent = data.error || "Could not edit this picture right now. Please try again.";
        }
      } catch (err) {
        pending.bubble.textContent = "Yaza is busy right now. Please try again in a few seconds.";
      } finally {
        sendBtn.disabled = false;
        userInput.focus();
      }
      return;
    }

    if (route.mode === "DOC_EDIT") {
      if (!isUnlimitedUser()) incrementUsedCount();
      const targetDoc = route.targetDoc;
      s.docContext = targetDoc;
      pendingFile = null;
      updateActiveAttachmentBadge();
      fileInput.value = "";

      const userLabel = (hasNewFile ? "📎 " + targetDoc.name + "\n" : "") + text;
      appendBubble(userLabel, "user");
      s.messages.push({ role: "user", content: userLabel });
      saveSessions();
      userInput.value = "";
      autoResizeInput();
      sendBtn.disabled = true;

      const pending = createThreeDotsBubble();
      try {
        const token = await getValidIdToken();
        const editPrompt = [
          "Edit this document according to the user's instruction: \"" + route.instruction + "\".",
          "STRICT RULES:",
          "- Preserve ALL original content, headings (#, ##, ###), Markdown tables (| col | col |), page order, names, dates, numbers, and factual results unless explicitly asked to change them.",
          "- If asked to 'edit it to excellence' or 'make it excellent', refine grammar, clarity, and professional tone while keeping every fact, name, date, number, and section intact.",
          "- Do NOT invent new facts and do NOT output any fake download links.",
          "- Output ONLY the complete edited document text in clean Markdown.",
          "",
          "ORIGINAL DOCUMENT (" + targetDoc.name + "):",
          targetDoc.content
        ].join("\n");

        const res = await fetch("/.netlify/functions/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
          body: JSON.stringify({
            intentMode: "DOC_EDIT",
            messages: [{ role: "user", content: editPrompt }],
            docContext: targetDoc,
            userMemory: userMemoryNotes || "",
            userTier: getEffectiveTier(),
            stream: false
          })
        });

        const data = await res.json();
        const editedText = (data.reply || "").trim();
        if (!editedText || data.error) {
          pending.bubble.textContent = "Yaza is busy right now. Please try again in a few seconds.";
          return;
        }

        const baseName = targetDoc.name.replace(/\.[^.]+$/, "");
        const outExt = route.outputFormat === "pdf" ? "pdf" : "docx";
        const outFileName = baseName + "-Edited." + outExt;
        const changesList = summarizeDocumentChanges(targetDoc.content, editedText);

        s.docContext = { name: targetDoc.name, ext: outExt, content: editedText, previousContent: targetDoc.content };
        s.lastJobSummary = "Edited document \"" + targetDoc.name + "\" (" + route.instruction + "). Changes made: " + changesList.join("; ");

        const outBlob = outExt === "pdf" ? createRealPdfBlob("", editedText, null) : createRealDocxBlob("", editedText, null);
        const downloadUrl = URL.createObjectURL(outBlob);

        pending.row.remove();
        const row = document.createElement("div");
        row.className = "msg-row ai";
        const b = document.createElement("div");
        b.className = "msg";

        const titleStrong = document.createElement("strong");
        titleStrong.textContent = "✅ Edited Document Ready: " + outFileName;
        b.appendChild(titleStrong);

        const noteP = document.createElement("p");
        noteP.style.cssText = "font-size:0.8rem;color:#94a3b8;margin-top:6px;";
        noteP.textContent = "Original text, headings, tables, names, dates, and numbers were preserved.";
        b.appendChild(noteP);

        const changesWrap = document.createElement("div");
        changesWrap.style.marginTop = "8px";
        const changesTitle = document.createElement("strong");
        changesTitle.textContent = "Changes made:";
        changesWrap.appendChild(changesTitle);
        const ul = document.createElement("ul");
        changesList.forEach(function (c) {
          const li = document.createElement("li");
          li.textContent = c;
          ul.appendChild(li);
        });
        changesWrap.appendChild(ul);
        b.appendChild(changesWrap);

        const dlA = document.createElement("a");
        dlA.href = downloadUrl;
        dlA.download = outFileName;
        dlA.className = "img-dl-btn";
        dlA.textContent = "⬇ Download " + outFileName;
        b.appendChild(dlA);

        row.appendChild(b);
        const newIdx = s.messages.length;
        row.appendChild(createMetaFeedbackBar(s.id + "_" + newIdx, "Edited " + outFileName + "\n\nChanges made:\n- " + changesList.join("\n- ")));
        chatBox.appendChild(row);
        scrollToElementTop(row);

        s.messages.push({ role: "assistant", content: "Edited **" + targetDoc.name + "** -> **" + outFileName + "**.\nChanges made:\n- " + changesList.join("\n- ") });
        saveSessions();
      } catch (err) {
        pending.bubble.textContent = "Yaza is busy right now. Please try again in a few seconds.";
      } finally {
        sendBtn.disabled = false;
        userInput.focus();
      }
      return;
    }

    if (route.mode === "DOC_CREATE") {
      if (!isUnlimitedUser()) incrementUsedCount();
      appendBubble(text, "user");
      s.messages.push({ role: "user", content: text });
      saveSessions();
      userInput.value = "";
      autoResizeInput();
      sendBtn.disabled = true;

      const pending = createThreeDotsBubble();
      try {
        const token = await getValidIdToken();
        const docPrompt = [
          "Write a comprehensive, clean document for: \"" + route.rawRequest + "\".",
          "- Start directly with the clean Document Title on Line 1.",
          "- Use clean Markdown headings and Markdown tables (| Col 1 | Col 2 |). Never invent fake download links."
        ].join("\n");

        const res = await fetch("/.netlify/functions/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
          body: JSON.stringify({
            intentMode: "DOC_CREATE",
            messages: [{ role: "user", content: docPrompt }],
            userMemory: userMemoryNotes || "",
            userTier: getEffectiveTier(),
            stream: false
          })
        });

        const data = await res.json();
        const docContent = (data.reply || "Document").trim();
        const firstLine = docContent.split("\n").find(function (l) { return l.trim().length > 2; }) || "Yaza_Document";
        const cleanTitle = sanitizePdfLine(firstLine).replace(/^[#*\s]+|[*]+$/g, "").slice(0, 80);
        const safeFileBase = cleanTitle.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 42) || "Yaza_Document";
        const outFileName = safeFileBase + "." + route.format;

        const outBlob = route.format === "pdf"
          ? createRealPdfBlob(cleanTitle, docContent, route.instInfo)
          : createRealDocxBlob(cleanTitle, docContent, route.instInfo);
        const downloadUrl = URL.createObjectURL(outBlob);

        s.docContext = { name: outFileName, ext: route.format, content: docContent };
        s.lastJobSummary = "Created new " + route.format.toUpperCase() + " document titled \"" + cleanTitle + "\".";
        updateActiveAttachmentBadge();

        pending.row.remove();
        const row = document.createElement("div");
        row.className = "msg-row ai";
        const b = document.createElement("div");
        b.className = "msg";

        const titleStrong = document.createElement("strong");
        titleStrong.textContent = "📄 " + cleanTitle;
        b.appendChild(titleStrong);

        const readyP = document.createElement("p");
        readyP.style.cssText = "margin-top:6px;color:#cbd5e1;";
        readyP.textContent = "Your " + route.format.toUpperCase() + " document is ready.";
        b.appendChild(readyP);

        const dlA = document.createElement("a");
        dlA.href = downloadUrl;
        dlA.download = outFileName;
        dlA.className = "img-dl-btn";
        dlA.textContent = "⬇ Download " + outFileName;
        b.appendChild(dlA);

        row.appendChild(b);
        const newIdx = s.messages.length;
        row.appendChild(createMetaFeedbackBar(s.id + "_" + newIdx, cleanTitle + "\n\n" + docContent));
        chatBox.appendChild(row);
        scrollToElementTop(row);

        s.messages.push({ role: "assistant", content: "Created document: **" + outFileName + "**" });
        saveSessions();
      } catch (err) {
        pending.bubble.textContent = "Yaza is busy right now. Please try again in a few seconds.";
      } finally {
        sendBtn.disabled = false;
        userInput.focus();
      }
      return;
    }

    if (route.mode === "GENERATE_PICTURE") {
      if (!isUnlimitedUser()) incrementUsedCount();
      appendBubble(text, "user");
      s.messages.push({ role: "user", content: text });
      saveSessions();
      userInput.value = "";
      autoResizeInput();
      sendBtn.disabled = true;

      const pending = createThreeDotsBubble();
      try {
        const token = await getValidIdToken();
        const res = await fetch("/.netlify/functions/image", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
          body: JSON.stringify({ mode: "IMAGE_GENERATE", prompt: route.prompt, preferReal: false })
        });
        const data = await res.json();
        if (data.imageUrl) {
          s.activeImageBase64 = data.imageUrl;
          s.lastJobSummary = "Generated a new picture of \"" + route.prompt + "\".";
          pending.row.remove();
          const newIdx = s.messages.length;
          const mKey = s.id + "_" + newIdx;
          appendImageBubble(route.prompt, data.imageUrl, true, mKey, null);
          s.messages.push({ role: "assistant", content: route.prompt, imageUrl: data.imageUrl });
          saveSessions();
        } else {
          pending.bubble.textContent = data.error || "Could not generate that picture right now.";
        }
      } catch (err) {
        pending.bubble.textContent = "Yaza is busy right now. Please try again in a few seconds.";
      } finally {
        sendBtn.disabled = false;
        userInput.focus();
      }
      return;
    }

    let displayMsg = text;
    if (hasNewFile) {
      s.docContext = pendingFile;
      displayMsg = (text ? text + "\n" : "") + "📎 " + pendingFile.name;
      pendingFile = null;
    }
    const imgSend = hasNewImage ? pendingImageBase64 : null;
    const vidSend = pendingVideoUrl;
    if (imgSend) s.activeImageBase64 = imgSend;
    pendingImageBase64 = null;
    pendingVideoUrl = null;
    updateActiveAttachmentBadge();
    fileInput.value = "";

    if (!isUnlimitedUser()) incrementUsedCount();
    const userLabelText = displayMsg || (vidSend ? "🎥 Recorded video" : "📷 Uploaded photo");
    appendBubble(userLabelText, "user", true, vidSend ? null : imgSend, null, vidSend);

    const aiPromptText = displayMsg || (vidSend ? "Describe what is happening in this video frame clearly." : "Analyze this image clearly.");
    s.messages.push({ role: "user", content: aiPromptText });
    saveSessions();
    userInput.value = "";
    autoResizeInput();

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      const offlineMsg = "No internet connection. Check your network.";
      const newIdx = s.messages.length;
      appendBubble(offlineMsg, "ai", true, null, s.id + "_" + newIdx);
      s.messages.push({ role: "assistant", content: offlineMsg });
      saveSessions();
      return;
    }

    sendBtn.disabled = true;

    const pending = createThreeDotsBubble();
    const FRIENDLY_BUSY_MSG = "Yaza is busy right now. Please try again in a few seconds.";
    const useStreaming = !imgSend;

    let liveSearchContext = "";
    if (route.needsLiveSearch) {
      try {
        const searchRes = await fetch("/.netlify/functions/web-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: aiPromptText.slice(0, 400) })
        });
        if (!searchRes.ok) {
          pending.bubble.textContent = "Search is busy, please try again.";
          sendBtn.disabled = false;
          userInput.focus();
          return;
        }
        const searchData = await searchRes.json();
        const webResults = Array.isArray(searchData && searchData.results) ? searchData.results : [];
        if (webResults.length) {
          const formattedSources = webResults.map(function (item, idx) {
            return "[" + (idx + 1) + "] " + String(item.title || item.url) + "\nURL: " + String(item.url) + "\nSnippet: " + String(item.content || "");
          }).join("\n\n");
          liveSearchContext =
            "[LIVE WEB SEARCH RESULTS]\n" +
            "Answer the user's question using ONLY these live search results for current facts, prices, dates, or events. " +
            "Do not guess or invent facts outside these results. At the end of your answer, list the source links clearly.\n\n" +
            formattedSources;
        } else {
          liveSearchContext =
            "[LIVE WEB SEARCH RESULTS]\n" +
            "No live web results were returned for this query. Tell the user clearly that no live search results were found and do not guess current facts.";
        }
      } catch (searchErr) {
        pending.bubble.textContent = (typeof navigator !== "undefined" && navigator.onLine === false)
          ? "No internet connection. Check your network."
          : "Search is busy, please try again.";
        sendBtn.disabled = false;
        userInput.focus();
        return;
      }
    }

    const effectiveMemory = [
      userMemoryNotes || "",
      s.lastJobSummary ? ("[PREVIOUS JOB IN THIS CHAT]\n" + s.lastJobSummary) : "",
      liveSearchContext
    ].filter(Boolean).join("\n\n");

    try {
      let idToken = await getValidIdToken();
      const payload = JSON.stringify({
        intentMode: "CHAT",
        messages: s.messages,
        imageBase64: imgSend,
        docContext: s.docContext || null,
        userMemory: effectiveMemory,
        userTier: getEffectiveTier(),
        stream: useStreaming
      });

      let res = null;
      let lastNetErr = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          res = await fetch("/.netlify/functions/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + idToken },
            body: payload
          });
          if (res.status === 401 && attempt === 0) { idToken = await getValidIdToken(true); continue; }
          if (res.status >= 500 && attempt < 2) { await new Promise(function (r) { setTimeout(r, 1000 * (attempt + 1)); }); continue; }
          break;
        } catch (fetchErr) {
          lastNetErr = fetchErr;
          if (attempt < 2) { await new Promise(function (r) { setTimeout(r, 1000 * (attempt + 1)); }); continue; }
          throw lastNetErr;
        }
      }

      if (!res) { pending.bubble.textContent = FRIENDLY_BUSY_MSG; return; }
      if (res.status === 401) { applyAuthUser(null); return; }
      if (!res.ok) { pending.bubble.textContent = FRIENDLY_BUSY_MSG; return; }

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = "";
        let accumulatedReply = "";
        let firstChunkArrived = false;
        let plainSpan = null;
        let midStreamInterrupted = false;

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            sseBuffer += decoder.decode(value, { stream: true });
            const lines = sseBuffer.split("\n");
            sseBuffer = lines.pop() || "";

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line || !line.startsWith("data:")) continue;
              const jsonPart = line.slice(5).trim();
              if (!jsonPart) continue;
              let evt = null;
              try { evt = JSON.parse(jsonPart); } catch (e) { continue; }
              if (evt.streamError) { midStreamInterrupted = true; break; }
              if (evt.delta) {
                if (!firstChunkArrived) {
                  firstChunkArrived = true;
                  pending.bubble.innerHTML = "";
                  plainSpan = document.createElement("div");
                  plainSpan.className = "stream-plain";
                  pending.bubble.appendChild(plainSpan);
                }
                const wasNearBottom = isNearChatBottom();
                accumulatedReply += evt.delta;
                plainSpan.textContent = accumulatedReply;
                if (wasNearBottom) scrollChatToBottom();
              }
            }
            if (midStreamInterrupted) break;
          }
        } catch (readErr) { midStreamInterrupted = true; }

        if (!firstChunkArrived || !accumulatedReply.trim()) { pending.bubble.textContent = FRIENDLY_BUSY_MSG; return; }

        const wasNearBottomAtEnd = isNearChatBottom();
        renderSimpleMarkdown(pending.bubble, accumulatedReply);

        if (midStreamInterrupted) {
          const note = document.createElement("div");
          note.className = "stream-partial-note";
          note.textContent = "Connection interrupted — showing the part generated so far.";
          pending.bubble.appendChild(note);
        }

        const newIdx = s.messages.length;
        const mKey = s.id + "_" + newIdx;
        pending.row.appendChild(createMetaFeedbackBar(mKey, accumulatedReply));
        s.messages.push({ role: "assistant", content: accumulatedReply });
        saveSessions();
        if (wasNearBottomAtEnd) scrollChatToBottom();
        return;
      }

      const data = await res.json();
      if (data.error) { pending.bubble.textContent = FRIENDLY_BUSY_MSG; return; }
      const reply = data.reply || FRIENDLY_BUSY_MSG;
      const newIdx = s.messages.length;
      const mKey = s.id + "_" + newIdx;
      renderSimpleMarkdown(pending.bubble, reply);
      pending.row.appendChild(createMetaFeedbackBar(mKey, reply));
      s.messages.push({ role: "assistant", content: reply });
      saveSessions();
      scrollToElementTop(pending.row);
    } catch (err) {
      pending.bubble.textContent = (typeof navigator !== "undefined" && navigator.onLine === false)
        ? "No internet connection. Check your network."
        : FRIENDLY_BUSY_MSG;
    } finally {
      sendBtn.disabled = false;
      userInput.focus();
    }
  };

  newChatBtn.onclick = createSession;
  if (!sessions.length) createSession();
  else {
    currentId = sessions.at(0).id;
    renderSidebar();
    renderChat();
  }
})();
