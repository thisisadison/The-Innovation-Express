import type { SubmissionStatus } from "@/db/schema";

export type Lang = "en" | "zh";

export const TRANSLATIONS = {
  en: {
    // Brand & Navbar
    brandTitle: "The Innovation",
    brandSub: "Express Portal",
    navHome: "Home",
    navMySubmissions: "My Submissions",
    navEditorTriage: "Editorial Review",
    navAdminConsole: "Admin Console",
    navMyAccount: "My Account",
    navSignOut: "Sign out",
    collapseSidebar: "Collapse sidebar",
    expandSidebar: "Expand sidebar",
    footerLeft: "The Innovation Express — Fast-Track Portal for",
    footerFamily: "Journal Family",
    footerRight: "Stage 1: Institutional Email Domain Verification · Confidential Manuscripts",

    // Common
    backToHome: "Back to Home",
    backToSignIn: "Back to Sign In",
    backToDashboard: "Back to Dashboard",
    backToMySubmissions: "Back to My Submissions",
    loading: "Loading...",
    optional: "optional",
    networkError: "Network error. Please try again.",
    save: "Save",
    saving: "Saving...",
    saved: "Saved",
    translateToZh: "Translate to 中文",
    translateToEn: "Translate to English",
    translating: "Translating...",
    showOriginal: "Show Original",
    translationError: "Translation unavailable right now.",
    translatedBadge: "Translated",

    // Pagination & Search
    pageShowing: "Showing",
    pageOf: "of",
    pagePrev: "Previous",
    pageNext: "Next",
    searchPlaceholderSubmissions: "Search title, author, email, or institution...",
    searchPlaceholderUsers: "Search name, email, or domain...",
    searchPlaceholderDomains: "Search domain or institution...",
    searchPlaceholderLogs: "Search action, actor, or target...",
    filterActiveOnly: "Active / Under Review",
    filterArchivedOnly: "Resolved / Archive",
    filterAllRoles: "All roles",
    filterAllTiers: "All tiers",

    // Admin Housekeeping
    hkTitle: "Storage & Data Housekeeping",
    hkSub:
      "Keep database tables and manuscript storage bounded so the portal stays fast over time.",
    hkStorageLabel: "Stored Manuscript Files",
    hkStorageOf: "of 1 GB free KV limit",
    hkExpiredAuthLabel: "Expired Auth Rows",
    hkExpiredAuthSub: "Expired sessions, used/expired OTPs, and stale rate limits",
    hkPruneAuthBtn: "Clean Up Expired Rows",
    hkOldFilesLabel: "Resolved PDFs (>30 days)",
    hkOldFilesSub:
      "Files on finalized submissions (text & review history stay intact)",
    hkPurgeFilesBtn: "Purge Resolved Files",
    hkOldLogsLabel: "Audit Logs (>90 days)",
    hkOldLogsSub: "Export CSV before trimming old records",
    hkExportCsvBtn: "Export CSV",
    hkPruneLogsBtn: "Prune Logs (>90d)",
    hkDoneAuth: "Cleaned up expired auth rows.",
    hkDoneFiles: "Purged old manuscript files.",
    hkDoneLogs: "Pruned old audit logs.",

    // Status labels
    status_DRAFT: "Draft",
    status_SUBMITTED: "Submitted",
    status_SCREENING: "Screening",
    status_IN_TRIAGE: "Under Review",
    status_FAST_TRACKED: "Fast-Tracked",
    status_TRANSFER: "Transfer Recommended",
    status_STANDARD_TRACK: "Standard Track",
    status_DECLINED: "Declined",

    // Role labels
    role_AUTHOR: "AUTHOR",
    role_EDITOR: "EDITOR",
    role_ADMIN: "ADMIN",

    // Domain status
    domain_APPROVED: "Approved",
    domain_PENDING_REVIEW: "Pending Review",
    domain_REJECTED: "Rejected",

    // Landing page
    heroBadge: "Fast-Track Express Submission · Institutional Verification",
    heroTitleBefore: "Accelerate breakthrough science to",
    heroTitleAccent: "The Innovation",
    heroTitleAfter: "editors.",
    heroDesc:
      "Skip the manual pre-screening bottleneck. Researchers with a verified university, observatory, or national-lab email can pitch high-potential manuscripts directly to editors of The Innovation Astronomy and sister journals.",
    heroCta: "Sign In / Register",
    heroCtaSubmit: "Submit Fast-Track Paper",
    heroCtaDashboard: "Go to My Submissions",
    heroCtaEditor: "Open Editorial Queue",
    howItWorksTitle: "How Fast-Track Works",
    howItWorksSub:
      "Built to capture credible, high-impact work early while filtering out noise.",
    step1Title: "1. Verify Institutional Email",
    step1Desc:
      "Enter your university, observatory, or research-institute email (e.g. @nao.cas.cn, @ox.ac.uk, @mit.edu) and confirm a 6-digit OTP code.",
    step2Title: "2. Submit Your Breakthrough Pitch",
    step2Desc:
      "Select your target journal, attach your private PDF or DOCX manuscript (up to 15 MB on KV / 25 MB on S3), and highlight why the result warrants accelerated attention.",
    step3Title: "3. Priority Editorial Review",
    step3Desc:
      "Editors immediately see your verified institution badge and route submissions directly to Fast-Track review, sister-journal transfer, or standard submission.",
    domainModelTitle: "3-Tier Institutional Domain Verification",
    tierGreenLabel: "Green · Instant Access",
    tierGreenDesc:
      "Pre-approved universities, academic TLDs (.edu, .edu.cn, .ac.uk, .ac.cn), observatories, and national labs.",
    tierAmberLabel: "Amber · Quick Review",
    tierAmberDesc:
      "Legitimate private R&D labs or smaller institutes not yet listed can request 1-click editorial domain approval.",
    tierRedLabel: "Red · Standard Track",
    tierRedDesc:
      "Personal webmail (gmail.com, qq.com, 163.com, etc.) and disposable addresses are directed to the standard submission track.",
    privacyNote:
      "Manuscripts are stored privately and served exclusively via authenticated, audited downloads.",
    journalsTitle: "Participating Journals",
    featuredBadge: "Featured Fast-Track",

    // Login
    loginTitle: "Sign in to Express Portal",
    loginSub: "Access your Fast-Track submissions or editorial review queue.",
    loginEmailLabel: "Institutional Email",
    loginPasswordLabel: "Password",
    loginForgot: "Forgot password?",
    loginSubmitting: "Signing in...",
    loginSubmit: "Sign in",
    loginNewAuthor: "New author?",
    loginRegisterBtn: "Register with Institutional Email",

    // Register
    regTitle: "Institutional Author Registration",
    regSub:
      "Verify your university, observatory, or research institute email for Fast-Track access.",
    regStep1: "1. Institutional Email",
    regStep2: "2. OTP & Account",
    regEmailLabel: "Institutional Email Address",
    regCheckDomain: "Check domain eligibility",
    regCheckingDomain: "Checking domain...",
    regTierAllow: "Verified Institutional Domain",
    regTierPending: "Domain Requires Quick Editorial Review",
    regTierBlock: "Personal / Disposable Email Not Eligible",
    regSendOtp: "Send 6-Digit Verification Code",
    regSendingOtp: "Sending verification code...",
    regChangeEmail: "Change",
    regOtpLabel: "6-Digit Verification Code",
    regOtpHint:
      "Check your inbox (or Spam folder). In local console mode, the code prints in the server terminal.",
    regFullNameLabel: "Full Name",
    regPasswordLabel: "Password (min 10 characters)",
    regPasswordPlaceholder: "Create a strong password",
    regAmberBoxTitle: "Institution Approval Request (Amber Domain)",
    regInstLabel: "Institution / Lab Name",
    regEvidenceLabel: "Official Website URL (optional)",
    regOrcidLabel: "ORCID iD",
    regCompleteBtn: "Verify Email & Create Account",
    regCompletingBtn: "Verifying & creating account...",
    regAlreadyVerified: "Already verified?",
    regSignInLink: "Sign in",

    // Reset Password
    resetTitle: "Reset Password",
    resetEmailLabel: "Account Email",
    resetSendBtn: "Send Reset Code",
    resetOtpLabel: "6-Digit Reset Code",
    resetNewPasswordLabel: "New Password (min 10 characters)",
    resetUpdateBtn: "Update Password",
    resetDoneMsg:
      "Your password has been updated and all previous sessions have been signed out.",
    resetReturnBtn: "Return to Sign In",

    // Dashboard
    dashLoading: "Loading your portal...",
    dashWelcome: "Welcome,",
    dashVerifiedPrefix: "Verified:",
    dashPendingPrefix: "Domain pending editorial review:",
    dashRejectedPrefix: "Domain not eligible for Fast-Track:",
    dashNewBtn: "New Fast-Track Submission",
    dashPendingBannerTitle:
      "Your email is verified — awaiting 1-click institutional domain approval.",
    dashPendingBannerBody:
      "Because your domain is not yet in our pre-approved academic list, an editor has received your request. Once approved, Fast-Track submission unlocks automatically for you and your colleagues.",
    dashListTitle: "Fast-Track Submissions",
    dashEmptyTitle: "No Fast-Track submissions yet.",
    dashEmptySub:
      "Submit your breakthrough manuscript pitch directly to journal editors.",
    dashStartBtn: "Start a Submission",
    dashViewDetails: "View details →",
    dashSubmittedPrefix: "Submitted",
    dashDraftPrefix: "Draft created",

    // Submit page
    submitTitle: "New Fast-Track Submission",
    submitSub:
      "Submit a concise breakthrough pitch and private manuscript directly to editors for accelerated review.",
    submitJournalLabel: "Target Journal",
    submitTitleLabel: "Manuscript Title",
    submitAbstractLabel: "Abstract",
    submitPitchLabel: "Significance & Fast-Track Pitch",
    submitCoAuthorsLabel: "Co-Authors",
    submitOrcidLabel: "Corresponding Author ORCID",
    submitFileLabel: "Manuscript File (PDF or DOCX)",
    submitFileDrop: "Click to select a .pdf or .docx manuscript",
    submitFileHint: "Stored privately. Magic-byte verified on upload.",
    submitSaveDraft: "Save as Draft",
    submitFinalize: "Submit Fast-Track",
    submitProcessing: "Processing...",

    // Submission detail
    detailLoading: "Loading submission...",
    detailAbstract: "Abstract",
    detailPitch: "Significance & Fast-Track Pitch",
    detailCoAuthors: "Co-Authors",
    detailManuscript: "Manuscript File",
    detailNoFile: "No file attached.",
    detailDownload: "Download Privately",
    detailTriageNotes: "Editorial Notes",
    detailSubmitDraft: "Submit Fast-Track",
    detailCreated: "Created:",
    detailSubmitted: "Submitted:",
    detailUpdated: "Updated",
    detailPipeline: "Pipeline:",

    // Editor page
    editorLoading: "Loading editorial queue...",
    editorTitle: "Editorial Review Queue",
    editorSub:
      "Review verified institutional submissions and approve pending research domains.",
    editorTabSubmissions: "Submissions",
    editorTabDomains: "Pending Domain Requests",
    editorAllStatuses: "All statuses",
    editorAllJournals: "All journals",
    editorNoMatches: "No submissions match the selected filters.",
    editorPitchLabel: "Pitch:",
    editorNotesPlaceholder: "Optional editor notes...",
    editorDownloadBtn: "Download PDF/DOCX",
    editorPurgeBtn: "Purge File",
    editorDeleteBtn: "Delete",
    editorNoDomainReqs: "No institutional domain requests yet.",
    editorRequestedBy: "Requested by",
    editorApproveBtn: "Approve & Allowlist",
    editorRejectBtn: "Reject",

    // Admin page
    adminLoading: "Loading admin console...",
    adminTitle: "Admin Console",
    adminSub:
      "Email quota guard, RBAC roles, institutional domain rules, and audit logs.",
    adminQuotaTitle: "Daily Email Quota Guard",
    adminQuotaSent: "sent",
    adminQuotaRemaining:
      "verification emails remaining today before atomic free-tier protection triggers HTTP 503.",
    adminDomainsTitle: "Institutional Domain Rules",
    adminSaveRule: "Save Rule",
    adminAllowOpt: "ALLOW (Green)",
    adminBlockOpt: "BLOCK (Red)",
    adminExactOpt: "Exact / Subdomain",
    adminSuffixOpt: "TLD Suffix",
    adminThDomain: "Domain",
    adminThInstitution: "Institution",
    adminThTier: "Tier",
    adminThSource: "Source",
    adminThAction: "Action",
    adminUsersTitle: "Users & RBAC Roles",
    adminThUser: "User",
    adminThDomainStatus: "Domain Status",
    adminThRole: "Role",
    adminThJoined: "Joined",
    adminAuditTitle: "Recent Audit Logs",
    adminThTime: "Time",
    adminThActor: "Actor",
    adminActorSystem: "System / Guest",
    adminThTarget: "Target",

    // Account / Settings page
    accountLoading: "Loading your account...",
    accountTitle: "My Account & Settings",
    accountSub:
      "Manage your profile details, display language, password, and active login sessions.",
    accountOverviewTitle: "Account Overview",
    accountEmail: "Email Address",
    accountRole: "Access Role",
    accountDomain: "Institutional Domain",
    accountDomainStatus: "Verification Status",
    accountMemberSince: "Member Since",
    accountProfileTitle: "Profile Details",
    accountFullName: "Full Name",
    accountInstitution: "Institution / Affiliation",
    accountOrcid: "ORCID iD",
    accountSaveProfile: "Save Profile",
    accountProfileSaved: "Profile updated successfully.",
    accountLangTitle: "Language Preference",
    accountLangSub:
      "Choose the interface language. You can also toggle EN / 中文 anytime from the top bar or translate individual submissions.",
    accountLangEn: "English",
    accountLangZh: "简体中文 (Simplified Chinese)",
    accountPasswordTitle: "Change Password",
    accountCurrentPassword: "Current Password",
    accountNewPassword: "New Password (min 10 characters)",
    accountConfirmPassword: "Confirm New Password",
    accountPasswordMismatch: "New passwords do not match.",
    accountChangePasswordBtn: "Update Password",
    accountPasswordSaved:
      "Password updated. Other logged-in devices have been signed out.",
    accountSessionsTitle: "Active Sessions",
    accountSessionsSub:
      "Devices currently signed into your account. Sign out other devices if you used a shared computer.",
    accountCurrentDevice: "Current device",
    accountSignOutOthers: "Sign out all other devices",
    accountRevokedMsg: "Signed out other active session(s).",
    accountNoOtherSessions: "Only this device is currently signed in.",
    accountSignedInAt: "Signed in:",
    accountExpiresAt: "Expires:",
    accountUnknownDevice: "Browser session",
  },
  zh: {
    // Brand & Navbar
    brandTitle: "The Innovation",
    brandSub: "快速投稿通道",
    navHome: "首页",
    navMySubmissions: "我的投稿",
    navEditorTriage: "编辑初审",
    navAdminConsole: "管理控制台",
    navMyAccount: "我的账户",
    navSignOut: "退出登录",
    collapseSidebar: "收起侧边栏",
    expandSidebar: "展开侧边栏",
    footerLeft: "The Innovation Express — 快速投稿平台 ·",
    footerFamily: "期刊矩阵",
    footerRight: "阶段一：机构邮箱域名验证 · 稿件严格保密",

    // Common
    backToHome: "返回首页",
    backToSignIn: "返回登录",
    backToDashboard: "返回控制台",
    backToMySubmissions: "返回我的投稿",
    loading: "加载中...",
    optional: "选填",
    networkError: "网络错误，请重试。",
    save: "保存",
    saving: "保存中...",
    saved: "已保存",
    translateToZh: "翻译为中文",
    translateToEn: "翻译为英文",
    translating: "翻译中...",
    showOriginal: "显示原文",
    translationError: "暂时无法翻译，请稍后重试。",
    translatedBadge: "已翻译",

    // Pagination & Search
    pageShowing: "显示",
    pageOf: "/",
    pagePrev: "上一页",
    pageNext: "下一页",
    searchPlaceholderSubmissions: "搜索标题、作者、邮箱或机构...",
    searchPlaceholderUsers: "搜索姓名、邮箱或域名...",
    searchPlaceholderDomains: "搜索域名或机构...",
    searchPlaceholderLogs: "搜索操作、操作人或对象...",
    filterActiveOnly: "待处理 / 审核中",
    filterArchivedOnly: "已办结 / 归档",
    filterAllRoles: "全部角色",
    filterAllTiers: "全部层级",

    // Admin Housekeeping
    hkTitle: "存储与数据维护",
    hkSub: "定期清理过期会话与已办结稿件文件，确保平台长期高效运行。",
    hkStorageLabel: "已存稿件文件",
    hkStorageOf: "（免费 KV 上限 1 GB）",
    hkExpiredAuthLabel: "过期认证记录",
    hkExpiredAuthSub: "已过期会话、已使用或过期验证码及旧限流记录",
    hkPruneAuthBtn: "清理过期记录",
    hkOldFilesLabel: "已办结稿件文件 (>30 天)",
    hkOldFilesSub: "仅删除大文件，保留文字元数据与审核记录",
    hkPurgeFilesBtn: "清理旧文件",
    hkOldLogsLabel: "审计日志 (>90 天)",
    hkOldLogsSub: "建议先导出 CSV 备份再裁剪旧日志",
    hkExportCsvBtn: "导出 CSV",
    hkPruneLogsBtn: "清理旧日志 (>90天)",
    hkDoneAuth: "已清理过期认证记录。",
    hkDoneFiles: "已清理旧稿件文件。",
    hkDoneLogs: "已清理旧审计日志。",

    // Status labels
    status_DRAFT: "草稿",
    status_SUBMITTED: "已提交",
    status_SCREENING: "预审中",
    status_IN_TRIAGE: "待初审",
    status_FAST_TRACKED: "已进入快速通道",
    status_TRANSFER: "建议转投",
    status_STANDARD_TRACK: "转常规投稿",
    status_DECLINED: "已拒稿",

    // Role labels
    role_AUTHOR: "作者",
    role_EDITOR: "编辑",
    role_ADMIN: "管理员",

    // Domain status
    domain_APPROVED: "已认证",
    domain_PENDING_REVIEW: "待审核",
    domain_REJECTED: "未通过",

    // Landing page
    heroBadge: "快速直投通道 · 机构身份核验",
    heroTitleBefore: "让突破性研究更快直达",
    heroTitleAccent: "The Innovation",
    heroTitleAfter: "编辑部。",
    heroDesc:
      "跳过繁琐的人工预审流程。拥有经认证的高校、天文台或国家级科研院所邮箱的研究人员，可将高潜力稿件直接提交给 The Innovation Astronomy 及姊妹期刊编辑。",
    heroCta: "登录 / 注册",
    heroCtaSubmit: "提交快速通道稿件",
    heroCtaDashboard: "查看我的投稿",
    heroCtaEditor: "进入编辑初审队列",
    howItWorksTitle: "快速通道流程",
    howItWorksSub: "在过滤无效投稿的同时，更早发现高质量突破性成果。",
    step1Title: "1. 验证机构邮箱",
    step1Desc:
      "输入您的高校、天文台或科研机构邮箱（如 @nao.cas.cn、@ox.ac.uk、@mit.edu），并通过 6 位验证码确认。",
    step2Title: "2. 提交研究亮点",
    step2Desc:
      "选择目标期刊，上传保密的 PDF 或 DOCX 稿件（KV 模式上限 15 MB / S3 模式上限 25 MB），并简述成果的突破意义。",
    step3Title: "3. 编辑优先分流",
    step3Desc:
      "编辑可直接看到您的机构认证标识，将稿件快速分流至快速通道、姊妹期刊转投或常规审稿流程。",
    domainModelTitle: "三级机构域名核验机制",
    tierGreenLabel: "绿色 · 即时通行",
    tierGreenDesc:
      "预置认可的高校、学术域名（.edu、.edu.cn、.ac.uk、.ac.cn）、天文台及国家实验室。",
    tierAmberLabel: "琥珀色 · 快速复核",
    tierAmberDesc:
      "尚未收录的正规研发机构或实验室，可在验证邮箱后提交一键域名白名单申请。",
    tierRedLabel: "红色 · 常规投稿",
    tierRedDesc:
      "个人邮箱（gmail.com、qq.com、163.com 等）及一次性邮箱将被引导至常规投稿通道。",
    privacyNote: "稿件均加密私密存储，仅限经身份认证并留痕的授权下载。",
    journalsTitle: "参与期刊",
    featuredBadge: "重点快速通道",

    // Login
    loginTitle: "登录快速投稿平台",
    loginSub: "访问您的快速通道投稿记录或编辑初审队列。",
    loginEmailLabel: "机构邮箱",
    loginPasswordLabel: "密码",
    loginForgot: "忘记密码？",
    loginSubmitting: "登录中...",
    loginSubmit: "登录",
    loginNewAuthor: "新作者？",
    loginRegisterBtn: "使用机构邮箱注册",

    // Register
    regTitle: "机构作者注册",
    regSub: "验证您的高校、天文台或科研院所邮箱以开通快速投稿权限。",
    regStep1: "1. 机构邮箱",
    regStep2: "2. 验证码与账户",
    regEmailLabel: "机构邮箱地址",
    regCheckDomain: "检查域名资格",
    regCheckingDomain: "检查中...",
    regTierAllow: "已认可的机构域名",
    regTierPending: "该域名需编辑快速复核",
    regTierBlock: "个人或一次性邮箱暂不支持",
    regSendOtp: "发送 6 位验证码",
    regSendingOtp: "正在发送验证码...",
    regChangeEmail: "更换邮箱",
    regOtpLabel: "6 位验证码",
    regOtpHint: "请查收收件箱（或垃圾邮件）。本地控制台模式下验证码将打印在终端中。",
    regFullNameLabel: "姓名",
    regPasswordLabel: "密码（至少 10 位）",
    regPasswordPlaceholder: "设置高强度密码",
    regAmberBoxTitle: "机构域名白名单申请（琥珀色域名）",
    regInstLabel: "机构 / 实验室名称",
    regEvidenceLabel: "官方网站链接（选填）",
    regOrcidLabel: "ORCID 编号",
    regCompleteBtn: "验证邮箱并创建账户",
    regCompletingBtn: "正在验证并创建账户...",
    regAlreadyVerified: "已有账户？",
    regSignInLink: "立即登录",

    // Reset Password
    resetTitle: "重置密码",
    resetEmailLabel: "账户邮箱",
    resetSendBtn: "发送重置验证码",
    resetOtpLabel: "6 位重置验证码",
    resetNewPasswordLabel: "新密码（至少 10 位）",
    resetUpdateBtn: "更新密码",
    resetDoneMsg: "您的密码已更新，所有既往登录会话已自动失效。",
    resetReturnBtn: "返回登录",

    // Dashboard
    dashLoading: "正在加载您的控制台...",
    dashWelcome: "欢迎，",
    dashVerifiedPrefix: "已认证：",
    dashPendingPrefix: "域名待编辑审核：",
    dashRejectedPrefix: "该域名不符合快速通道资格：",
    dashNewBtn: "新建快速投稿",
    dashPendingBannerTitle: "您的邮箱已验证——正等待编辑一键批准机构域名。",
    dashPendingBannerBody:
      "由于您的域名尚未收录在预置学术列表中，编辑已收到您的申请。批准后，您及同机构同事将自动解锁快速投稿权限。",
    dashListTitle: "快速通道投稿",
    dashEmptyTitle: "暂无快速投稿记录。",
    dashEmptySub: "直接向期刊编辑提交您的突破性研究摘要与稿件。",
    dashStartBtn: "开始投稿",
    dashViewDetails: "查看详情 →",
    dashSubmittedPrefix: "提交于",
    dashDraftPrefix: "草稿创建于",

    // Submit page
    submitTitle: "新建快速投稿",
    submitSub: "提交精炼的突破亮点与私密稿件，供编辑优先评估。",
    submitJournalLabel: "目标期刊",
    submitTitleLabel: "稿件标题",
    submitAbstractLabel: "摘要",
    submitPitchLabel: "研究意义与快速通道自荐",
    submitCoAuthorsLabel: "共同作者",
    submitOrcidLabel: "通讯作者 ORCID",
    submitFileLabel: "稿件文件（PDF 或 DOCX）",
    submitFileDrop: "点击选择 .pdf 或 .docx 稿件",
    submitFileHint: "私密存储，上传时自动校验文件头魔数。",
    submitSaveDraft: "存为草稿",
    submitFinalize: "正式提交快速通道",
    submitProcessing: "处理中...",

    // Submission detail
    detailLoading: "正在加载稿件...",
    detailAbstract: "摘要",
    detailPitch: "研究意义与快速通道自荐",
    detailCoAuthors: "共同作者",
    detailManuscript: "稿件文件",
    detailNoFile: "未附带文件。",
    detailDownload: "私密下载",
    detailTriageNotes: "编辑初审意见",
    detailSubmitDraft: "正式提交快速通道",
    detailCreated: "创建于：",
    detailSubmitted: "提交于：",
    detailUpdated: "更新于",
    detailPipeline: "流程节点：",

    // Editor page
    editorLoading: "正在加载编辑初审队列...",
    editorTitle: "编辑初审队列",
    editorSub: "审阅经认证的机构投稿并审批待复核域名申请。",
    editorTabSubmissions: "投稿列表",
    editorTabDomains: "待审域名申请",
    editorAllStatuses: "全部状态",
    editorAllJournals: "全部期刊",
    editorNoMatches: "没有符合筛选条件的稿件。",
    editorPitchLabel: "亮点自荐：",
    editorNotesPlaceholder: "可选：填写编辑初审备注...",
    editorDownloadBtn: "下载 PDF/DOCX",
    editorPurgeBtn: "清理文件",
    editorDeleteBtn: "删除",
    editorNoDomainReqs: "暂无待审域名申请。",
    editorRequestedBy: "申请人",
    editorApproveBtn: "批准并加入白名单",
    editorRejectBtn: "拒绝",

    // Admin page
    adminLoading: "正在加载管理控制台...",
    adminTitle: "管理控制台",
    adminSub: "邮件配额保护、RBAC 角色权限、机构域名规则与审计日志。",
    adminQuotaTitle: "每日邮件配额保护",
    adminQuotaSent: "已发送",
    adminQuotaRemaining:
      "封验证邮件剩余（达到上限后将自动触发 HTTP 503 保护）。",
    adminDomainsTitle: "机构域名规则",
    adminSaveRule: "保存规则",
    adminAllowOpt: "允许 (绿色)",
    adminBlockOpt: "拦截 (红色)",
    adminExactOpt: "精确 / 子域名",
    adminSuffixOpt: "顶级域名后缀",
    adminThDomain: "域名",
    adminThInstitution: "机构名称",
    adminThTier: "层级",
    adminThSource: "来源",
    adminThAction: "操作",
    adminUsersTitle: "用户与 RBAC 角色",
    adminThUser: "用户",
    adminThDomainStatus: "域名状态",
    adminThRole: "角色",
    adminThJoined: "注册时间",
    adminAuditTitle: "最近审计日志",
    adminThTime: "时间",
    adminThActor: "操作人",
    adminActorSystem: "系统 / 访客",
    adminThTarget: "对象",

    // Account / Settings page
    accountLoading: "正在加载账户设置...",
    accountTitle: "我的账户与设置",
    accountSub: "管理个人资料、界面语言、登录密码及当前活跃会话。",
    accountOverviewTitle: "账户概览",
    accountEmail: "邮箱地址",
    accountRole: "访问权限",
    accountDomain: "机构域名",
    accountDomainStatus: "认证状态",
    accountMemberSince: "注册时间",
    accountProfileTitle: "个人资料",
    accountFullName: "姓名",
    accountInstitution: "所属机构",
    accountOrcid: "ORCID 编号",
    accountSaveProfile: "保存资料",
    accountProfileSaved: "个人资料已更新。",
    accountLangTitle: "语言偏好",
    accountLangSub:
      "选择界面显示语言。您也可随时通过顶部栏切换中英文，或按需翻译具体投稿内容。",
    accountLangEn: "English（英文）",
    accountLangZh: "简体中文",
    accountPasswordTitle: "修改密码",
    accountCurrentPassword: "当前密码",
    accountNewPassword: "新密码（至少 10 位）",
    accountConfirmPassword: "确认新密码",
    accountPasswordMismatch: "两次输入的新密码不一致。",
    accountChangePasswordBtn: "更新密码",
    accountPasswordSaved: "密码已更新，其他已登录设备已自动退出。",
    accountSessionsTitle: "活跃会话",
    accountSessionsSub:
      "当前已登录您账户的设备列表。如曾在公用电脑登录，请退出其他设备。",
    accountCurrentDevice: "当前设备",
    accountSignOutOthers: "退出其他所有设备",
    accountRevokedMsg: "已退出其他活跃会话。",
    accountNoOtherSessions: "当前仅此设备在线。",
    accountSignedInAt: "登录时间：",
    accountExpiresAt: "过期时间：",
    accountUnknownDevice: "浏览器会话",
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

export function getLocalizedStatusLabel(
  status: SubmissionStatus,
  lang: Lang
): string {
  const key = `status_${status}` as TranslationKey;
  return TRANSLATIONS[lang][key] ?? status;
}

export function getLocalizedRoleLabel(
  role: "AUTHOR" | "EDITOR" | "ADMIN",
  lang: Lang
): string {
  const key = `role_${role}` as TranslationKey;
  return TRANSLATIONS[lang][key] ?? role;
}

export function getLocalizedDomainStatus(
  status: "APPROVED" | "PENDING_REVIEW" | "REJECTED",
  lang: Lang
): string {
  const key = `domain_${status}` as TranslationKey;
  return TRANSLATIONS[lang][key] ?? status;
}
