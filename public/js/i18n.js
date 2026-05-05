/* ============================================
   BC INVESTMENT GROUP — Multi-Language (BM, EN, ZH)
   ============================================ */

const LANGUAGES = {
  en: { label: 'English', flag: '🇬🇧' },
  ms: { label: 'Bahasa Melayu', flag: '🇲🇾' },
  zh: { label: '中文', flag: '🇨🇳' },
};

let currentLang = localStorage.getItem('bc_invest_lang') || 'en';

const T = {
  // ===== Common =====
  appName: { en: 'BC Investment Group', ms: 'BC Investment Group', zh: 'BC Investment Group' },
  logout: { en: 'Logout', ms: 'Log Keluar', zh: '登出' },
  submit: { en: 'Submit', ms: 'Hantar', zh: '提交' },
  cancel: { en: 'Cancel', ms: 'Batal', zh: '取消' },
  close: { en: 'Close', ms: 'Tutup', zh: '关闭' },
  loading: { en: 'Loading...', ms: 'Memuatkan...', zh: '加载中...' },
  processing: { en: 'Processing...', ms: 'Memproses...', zh: '处理中...' },
  active: { en: 'active', ms: 'aktif', zh: '活跃' },
  suspended: { en: 'suspended', ms: 'digantung', zh: '已暂停' },
  pending: { en: 'pending', ms: 'menunggu', zh: '待处理' },
  completed: { en: 'completed', ms: 'selesai', zh: '已完成' },
  rejected: { en: 'rejected', ms: 'ditolak', zh: '已拒绝' },
  deposit: { en: 'deposit', ms: 'deposit', zh: '存款' },
  withdrawal: { en: 'withdrawal', ms: 'pengeluaran', zh: '提款' },
  adjustment: { en: 'Adjustment', ms: 'Pelarasan', zh: '调整' },
  profit: { en: 'Profit', ms: 'Untung', zh: '利润' },
  manual: { en: 'manual', ms: 'manual', zh: '人工' },
  system: { en: 'System', ms: 'Sistem', zh: '系统' },
  confirm: { en: 'Confirm', ms: 'Sahkan', zh: '确认' },
  areYouSure: { en: 'Are you sure?', ms: 'Adakah anda pasti?', zh: '您确定吗？' },
  yesConfirm: { en: 'Yes, Confirm', ms: 'Ya, Sahkan', zh: '是的，确认' },
  noCancel: { en: 'No, Cancel', ms: 'Tidak, Batal', zh: '不，取消' },

  // ===== Login =====
  signIn: { en: 'Sign In', ms: 'Log Masuk', zh: '登录' },
  signInSubtitle: { en: 'Sign in to your investment account', ms: 'Log masuk ke akaun pelaburan anda', zh: '登录您的投资账户' },
  email: { en: 'Email Address', ms: 'Alamat E-mel', zh: '电子邮件' },
  password: { en: 'Password', ms: 'Kata Laluan', zh: '密码' },
  signingIn: { en: 'Signing in...', ms: 'Sedang log masuk...', zh: '登录中...' },
  forgotPassword: { en: 'Forgot Password?', ms: 'Lupa Kata Laluan?', zh: '忘记密码？' },
  resetPassword: { en: 'Reset Password', ms: 'Set Semula Kata Laluan', zh: '重置密码' },
  sendResetLink: { en: 'Send Reset Link', ms: 'Hantar Pautan Menetapkan Semula', zh: '发送重置链接' },
  backToLogin: { en: 'Back to Login', ms: 'Kembali ke Log Masuk', zh: '返回登录' },
  enterEmailReset: { en: 'Enter your email to receive a password reset link', ms: 'Masukkan e-mel anda untuk menerima pautan set semula kata laluan', zh: '输入您的电子邮件以接收密码重置链接' },
  resetLinkSent: { en: 'If the email exists, a reset link has been sent.', ms: 'Jika e-mel tersebut wujud, pautan set semula telah dihantar.', zh: '如果电子邮件存在，重置链接已发送。' },
  newPassword: { en: 'New Password', ms: 'Kata Laluan Baru', zh: '新密码' },
  confirmNewPassword: { en: 'Confirm New Password', ms: 'Sahkan Kata Laluan Baru', zh: '确认新密码' },
  passwordsDoNotMatch: { en: 'Passwords do not match', ms: 'Kata laluan tidak sepadan', zh: '密码不匹配' },
  passwordResetSuccess: { en: 'Password reset successful! You can now login.', ms: 'Set semula kata laluan berjaya! Anda boleh log masuk sekarang.', zh: '密码重置成功！您现在可以登录。' },
  managedByAdmin: { en: 'Registered By', ms: 'Didaftarkan Oleh', zh: '注册人' },
  globalUserList: { en: 'User List', ms: 'Senarai Pengguna', zh: '用户列表' },
  allAccountsPlatform: { en: 'All registered accounts across the platform', ms: 'Semua akaun yang didaftarkan di seluruh platform', zh: '平台上的所有注册账户' },


  // ===== Navbar =====
  navOverview: { en: '📊 Overview', ms: '📊 Ringkasan', zh: '📊 概览' },
  navUsers: { en: '👥 Users', ms: '👥 Pengguna', zh: '👥 用户' },
  navTransactions: { en: '💳 Transactions', ms: '💳 Transaksi', zh: '💳 交易' },
  navDashboard: { en: '📊 Dashboard', ms: '📊 Papan Pemuka', zh: '📊 仪表板' },
  navHistory: { en: '📋 History', ms: '📋 Sejarah', zh: '📋 历史' },
  navSettings: { en: '⚙️ Settings', ms: '⚙️ Tetapan', zh: '⚙️ 设置' },

  // ===== User Dashboard =====
  yourBalance: { en: 'Your Balance', ms: 'Baki Anda', zh: '您的余额' },
  withdraw: { en: '📤 Withdraw', ms: '📤 Pengeluaran', zh: '📤 提款' },
  totalDeposits: { en: 'Total Deposits', ms: 'Jumlah Deposit', zh: '总存款' },
  totalWithdrawals: { en: 'Total Withdrawals', ms: 'Jumlah Pengeluaran', zh: '总提款' },
  totalProfit: { en: 'Total Profit', ms: 'Jumlah Keuntungan', zh: '总利润' },
  pendingRequests: { en: 'Pending Requests', ms: 'Permintaan Menunggu', zh: '待处理请求' },
  recentTransactions: { en: 'Recent Transactions', ms: 'Transaksi Terkini', zh: '最近交易' },
  latestActivity: { en: 'Your latest account activity', ms: 'Aktiviti akaun terkini anda', zh: '您的最近账户活动' },
  viewAll: { en: 'View All', ms: 'Lihat Semua', zh: '查看全部' },
  noTransactions: { en: 'No transactions yet.', ms: 'Belum ada transaksi.', zh: '暂无交易记录。' },

  // ===== Bitcoin Chart =====
  btcLiveChart: { en: 'Chart Data', ms: 'Data Carta', zh: '图表数据' },
  btcChartSubtitle: { en: '30-day live market trend', ms: 'Trend pasaran 30 hari', zh: '30 天实时市场趋势' },
  failedToLoadData: { en: 'Failed to load live data', ms: 'Gagal memuatkan data', zh: '加载数据失败' },

  // ===== Transaction Table =====
  colId: { en: 'ID', ms: 'ID', zh: 'ID' },
  colType: { en: 'Type', ms: 'Jenis', zh: '类型' },
  colAmount: { en: 'Amount', ms: 'Jumlah', zh: '金额' },
  colMethod: { en: 'Method', ms: 'Kaedah', zh: '方式' },
  colStatus: { en: 'Status', ms: 'Status', zh: '状态' },
  colDate: { en: 'Date', ms: 'Tarikh', zh: '日期' },
  colNote: { en: 'Note', ms: 'Nota', zh: '备注' },
  colUser: { en: 'User', ms: 'Pengguna', zh: '用户' },
  colActions: { en: 'Actions', ms: 'Tindakan', zh: '操作' },

  // ===== Transaction History =====
  transactionHistory: { en: 'Transaction History', ms: 'Sejarah Transaksi', zh: '交易历史' },
  completeRecord: { en: 'Complete record of your account activity', ms: 'Rekod lengkap aktiviti akaun anda', zh: '您的完整账户活动记录' },
  backToDashboard: { en: '← Back to Dashboard', ms: '← Kembali ke Papan Pemuka', zh: '← 返回仪表板' },
  allTypes: { en: 'All Types', ms: 'Semua Jenis', zh: '所有类型' },
  allStatus: { en: 'All Status', ms: 'Semua Status', zh: '所有状态' },
  deposits: { en: 'Deposits', ms: 'Deposit', zh: '存款' },
  withdrawals: { en: 'Withdrawals', ms: 'Pengeluaran', zh: '提款' },
  adjustments: { en: 'Adjustments', ms: 'Penyesuaian', zh: '调整' },
  transactions: { en: 'transactions', ms: 'transaksi', zh: '笔交易' },
  noTransactionsFound: { en: 'No transactions found', ms: 'Tiada transaksi ditemui', zh: '未找到交易记录' },

  // ===== Withdrawal Modal =====
  requestWithdrawal: { en: 'Request Withdrawal', ms: 'Mohon Pengeluaran', zh: '申请提款' },
  availableBalance: { en: 'Available Balance', ms: 'Baki Tersedia', zh: '可用余额' },
  amountMYR: { en: 'Amount (MYR)', ms: 'Jumlah (MYR)', zh: '金额 (MYR)' },
  minWithdrawal: { en: 'Minimum withdrawal: MYR 1.00', ms: 'Pengeluaran minimum: MYR 1.00', zh: '最低提款金额：MYR 1.00' },
  fullNameIC: { en: 'Full Name (as in IC/ID)', ms: 'Nama Penuh (seperti dalam IC)', zh: '全名（与身份证一致）' },
  fullNamePlaceholder: { en: 'e.g. MUHAMMAD ALI BIN ABU', ms: 'cth. MUHAMMAD ALI BIN ABU', zh: '例：MUHAMMAD ALI BIN ABU' },
  bankName: { en: 'Bank Name', ms: 'Nama Bank', zh: '银行名称' },
  selectBank: { en: '— Select your bank —', ms: '— Pilih bank anda —', zh: '— 选择您的银行 —' },
  bankAccountNumber: { en: 'Bank Account Number', ms: 'Nombor Akaun Bank', zh: '银行账号' },
  bankAccPlaceholder: { en: 'e.g. 1234567890', ms: 'cth. 1234567890', zh: '例：1234567890' },
  submitWithdrawal: { en: '📤 Submit Withdrawal', ms: '📤 Hantar Pengeluaran', zh: '📤 提交提款' },
  withdrawalSubmitted: { en: 'Withdrawal request submitted! Awaiting admin approval.', ms: 'Permohonan pengeluaran dihantar! Menunggu kelulusan admin.', zh: '提款申请已提交！等待管理员审批。' },

  // ===== Deposit Modal =====
  requestDeposit: { en: 'Request Deposit', ms: 'Mohon Deposit', zh: '申请存款' },
  depositAmount: { en: 'Deposit Amount (MYR)', ms: 'Jumlah Deposit (MYR)', zh: '存款金额 (MYR)' },
  depositNote: { en: 'Reference / Note', ms: 'Rujukan / Nota', zh: '参考/备注' },
  depositNotePlaceholder: { en: 'e.g. Bank transfer receipt #12345', ms: 'cth. Resit pindahan bank #12345', zh: '例：银行转账收据 #12345' },
  submitDeposit: { en: '📥 Submit Deposit', ms: '📥 Hantar Deposit', zh: '📥 提交存款' },
  depositSubmitted: { en: 'Deposit request submitted! Awaiting admin approval.', ms: 'Permohonan deposit dihantar! Menunggu kelulusan admin.', zh: '存款申请已提交！等待管理员审批。' },

  // ===== Admin Dashboard =====
  adminDashboard: { en: 'Admin Dashboard', ms: 'Papan Pemuka Admin', zh: '管理员仪表板' },
  adminSubtitle: { en: 'Manage users, transactions, and system operations', ms: 'Urus pengguna, transaksi, dan operasi sistem', zh: '管理用户、交易和系统操作' },
  totalUsers: { en: 'Total Users', ms: 'Jumlah Pengguna', zh: '总用户数' },
  totalBalance: { en: 'Total Balance', ms: 'Jumlah Baki', zh: '总余额' },
  pendingApprovals: { en: 'Pending Approvals', ms: 'Kelulusan Menunggu', zh: '待审批' },
  todayTransactions: { en: 'Today Transactions', ms: 'Transaksi Hari Ini', zh: '今日交易' },
  pendingRequestsAdmin: { en: 'Pending Requests', ms: 'Permintaan Menunggu', zh: '待处理请求' },
  noPending: { en: 'No pending requests — all caught up! 🎉', ms: 'Tiada permintaan menunggu — semua selesai! 🎉', zh: '没有待处理的请求 — 一切就绪！🎉' },
  approve: { en: 'Approve', ms: 'Lulus', zh: '批准' },
  reject: { en: 'Reject', ms: 'Tolak', zh: '拒绝' },

  // ===== Admin Users =====
  createUser: { en: '+ Create User', ms: '+ Cipta Pengguna', zh: '+ 创建用户' },
  totalAccounts: { en: 'total accounts', ms: 'jumlah akaun', zh: '个账户' },
  createNewUser: { en: 'Create New User', ms: 'Cipta Pengguna Baru', zh: '创建新用户' },
  fullName: { en: 'Full Name', ms: 'Nama Penuh', zh: '全名' },
  role: { en: 'Role', ms: 'Peranan', zh: '角色' },
  user: { en: 'User', ms: 'Pengguna', zh: '用户' },
  admin: { en: 'Admin', ms: 'Admin', zh: '管理员' },
  createUserBtn: { en: '👤 Create User', ms: '👤 Cipta Pengguna', zh: '👤 创建用户' },
  userCreated: { en: 'User created successfully!', ms: 'Pengguna berjaya dicipta!', zh: '用户创建成功！' },
  editBalance: { en: 'Edit Balance', ms: 'Edit Baki', zh: '编辑余额' },
  adjustBalance: { en: 'Adjust Balance', ms: 'Laras Baki', zh: '调整余额' },
  currentBalance: { en: 'Current Balance', ms: 'Baki Semasa', zh: '当前余额' },
  adjustmentAmount: { en: 'Adjustment Amount (MYR)', ms: 'Jumlah Penyesuaian (MYR)', zh: '调整金额 (MYR)' },
  adjustmentHint: { en: 'Use positive to add, negative to deduct', ms: 'Gunakan positif untuk tambah, negatif untuk tolak', zh: '正数增加，负数扣除' },
  reason: { en: 'Reason', ms: 'Sebab', zh: '原因' },
  applyAdjustment: { en: 'Apply Adjustment', ms: 'Terap Pelarasan', zh: '应用调整' },
  addProfit: { en: 'Add Profit', ms: 'Tambah Untung', zh: '添加利润' },
  profitAmount: { en: 'Profit Amount', ms: 'Amaun Untung', zh: '利润金额' },
  profitNote: { en: 'Reason/Note', ms: 'Sebab/Nota', zh: '原因/备注' },
  applyProfit: { en: 'Apply Profit', ms: 'Terap Untung', zh: '应用利润' },
  balanceAdjusted: { en: 'Balance adjusted', ms: 'Baki telah dilaraskan', zh: '余额已调整' },
  profitAdded: { en: 'Profit added successfully', ms: 'Untung berjaya ditambah', zh: '利润已成功添加' },
  deleteUser: { en: 'Delete', ms: 'Padam', zh: '删除用户' },
  confirmDeleteUser: { en: 'Are you sure you want to delete this user? This cannot be undone and will remove all their transactions and invoices.', ms: 'Adakah anda pasti mahu memadam pengguna ini? Ini tidak boleh dikembalikan dan semua transaksi dan invois mereka akan dipadamkan.', zh: '您确定要删除此用户吗？此操作无法撤销，并会删除其所有的交易与发票记录。' },
  userDeleted: { en: 'User deleted successfully', ms: 'Pengguna berjaya dipadam', zh: '用户删除成功' },
  searchUserPlaceholder: { en: 'Search name/email...', ms: 'Cari nama/e-mel...', zh: '搜索姓名/电子邮件...' },
  allRoles: { en: 'All Roles', ms: 'Semua Peranan', zh: '所有角色' },

  // ===== Admin Transactions =====
  allTransactions: { en: 'All Transactions', ms: 'Semua Transaksi', zh: '所有交易' },
  systemTransactions: { en: 'Complete transaction log across all users', ms: 'Log transaksi lengkap untuk semua pengguna', zh: '所有用户的完整交易记录' },

  // ===== Confirm Dialogs =====
  confirmApprove: { en: 'Are you sure you want to APPROVE this transaction?', ms: 'Adakah anda pasti mahu LULUSKAN transaksi ini?', zh: '您确定要批准此交易吗？' },
  confirmReject: { en: 'Are you sure you want to REJECT this transaction?', ms: 'Adakah anda pasti mahu TOLAK transaksi ini?', zh: '您确定要拒绝此交易吗？' },
  transactionApproved: { en: 'Transaction approved!', ms: 'Transaksi diluluskan!', zh: '交易已批准！' },
  transactionRejected: { en: 'Transaction rejected.', ms: 'Transaksi ditolak.', zh: '交易已拒绝。' },

  // ===== Payment Toasts =====
  paymentSuccess: { en: 'Payment completed successfully!', ms: 'Pembayaran berjaya!', zh: '付款成功！' },
  paymentCancelled: { en: 'Payment was cancelled', ms: 'Pembayaran dibatalkan', zh: '付款已取消' },
  paymentError: { en: 'Payment error occurred', ms: 'Ralat pembayaran berlaku', zh: '付款出错' },

  // ===== Balance =====
  balance: { en: 'Balance', ms: 'Baki', zh: '余额' },
  joined: { en: 'Joined', ms: 'Disertai', zh: '加入日期' },
  name: { en: 'Name', ms: 'Nama', zh: '姓名' },
  settingsUpdated: { en: 'Settings updated successfully', ms: 'Tetapan berjaya dikemaskini', zh: '设置更新成功' },
  passwordUpdated: { en: 'Password updated successfully', ms: 'Kata laluan berjaya dikemaskini', zh: '密码更新成功' },
  manageAccountSettings: { en: 'Manage your profile and security settings', ms: 'Urus profil dan tetapan keselamatan anda', zh: '管理您的个人资料和安全设置' },
  profileSettings: { en: 'Profile Settings', ms: 'Tetapan Profil', zh: '个人资料设置' },
  securitySettings: { en: 'Security Settings', ms: 'Tetapan Keselamatan', zh: '安全设置' },
  bankDetailHint: { en: 'Format: Bank Name - Account Number', ms: 'Format: Nama Bank - Nombor Akaun', zh: '格式：银行名称 - 账号' },

  // ===== Settings =====
  settings: { en: 'Settings', ms: 'Tetapan', zh: '设置' },
  changePassword: { en: 'Change Password', ms: 'Tukar Kata Laluan', zh: '修改密码' },
  personalDetails: { en: 'Personal Details', ms: 'Maklumat Peribadi', zh: '个人资料' },
  phone: { en: 'Phone Number', ms: 'Nombor Telefon', zh: '电话号码' },
  bankDetails: { en: 'Bank Details', ms: 'Maklumat Bank', zh: '银行资料' },
  bankName: { en: 'Bank Name', ms: 'Nama Bank', zh: '银行名称' },
  accountNumber: { en: 'Account Number', ms: 'Nombor Akaun', zh: '账号' },
  address: { en: 'Address', ms: 'Alamat', zh: '地址' },
  currentPassword: { en: 'Current Password', ms: 'Kata Laluan Semasa', zh: '当前密码' },
  newPassword: { en: 'New Password', ms: 'Kata Laluan Baru', zh: '新密码' },
  updateSettings: { en: 'Update Settings', ms: 'Kemaskini Tetapan', zh: '更新设置' },
  installApp: { en: 'Install App', ms: 'Pasang Aplikasi', zh: '安装应用' },
  howToInstall: { en: 'How to Install', ms: 'Cara Pasang', zh: '如何安装' },
  install: { en: 'Install', ms: 'Pasang', zh: '安装' },
  addToHome: { en: 'Add to Home', ms: 'Tambah ke Utama', zh: '添加到主屏' },
  appInstalled: { en: 'App Installed', ms: 'Aplikasi Dipasang', zh: '应用已安装' },
  lastSeen: { en: 'Last seen', ms: 'Dilihat terakhir', zh: '最后在线' },
  updatePassword: { en: 'Update Password', ms: 'Kemaskini Kata Laluan', zh: '更新密码' },

  // ===== Admin User Detail =====
  userDetails: { en: 'User Details', ms: 'Butiran Pengguna', zh: '用户详情' },
  loginAsUser: { en: '🔑 Login as User', ms: '🔑 Log Masuk Sebagai', zh: '🔑 以用户身份登录' },
  loginAsAdmin: { en: '🔑 Login as Admin', ms: '🔑 Log Masuk Admin', zh: '🔑 以管理员身份登录' },
  editUser: { en: '✏️ Edit', ms: '✏️ Edit', zh: '✏️ 编辑' },
  adjustBalanceBtn: { en: '💰 Balance', ms: '💰 Baki', zh: '💰 余额' },
  confirmLoginAs: { en: 'Login as this user? You will be switched to their account.', ms: 'Log masuk sebagai pengguna ini? Anda akan ditukar ke akaun mereka.', zh: '以此用户身份登录？您将切换到他们的账户。' },
  loginAsSuccess: { en: 'Switched to user account', ms: 'Ditukar ke akaun pengguna', zh: '已切换到用户账户' },
  noData: { en: 'Not provided', ms: 'Tidak disediakan', zh: '未提供' },
  totalTx: { en: 'Total Transactions', ms: 'Jumlah Transaksi', zh: '总交易数' },

  // ===== Transaction Detail =====
  transactionDetails: { en: 'Transaction Details', ms: 'Butiran Transaksi', zh: '交易详情' },
  processedBy: { en: 'Processed By', ms: 'Diproses Oleh', zh: '处理人' },
  createdAt: { en: 'Created', ms: 'Dicipta', zh: '创建时间' },
  updatedAt: { en: 'Updated', ms: 'Dikemaskini', zh: '更新时间' },

  // ===== Withdrawal & Invoice =====
  pendingWithdrawals: { en: 'Pending Withdrawals', ms: 'Pengeluaran Menunggu', zh: '待处理提款' },
  withdrawalRequest: { en: 'Withdrawal Request', ms: 'Permintaan Pengeluaran', zh: '提款请求' },
  withdrawalAmount: { en: 'Withdrawal Amount', ms: 'Jumlah Pengeluaran', zh: '提款金额' },
  generateInvoice: { en: 'Invoice', ms: 'Invois', zh: '发票' },
  createInvoice: { en: 'Create Invoice', ms: 'Cipta Invois', zh: '创建发票' },
  invoiceCreated: { en: 'Invoice created successfully', ms: 'Invois berjaya dicipta', zh: '发票创建成功' },
  invoice: { en: 'Invoice', ms: 'Invois', zh: '发票' },
  invoiceFor: { en: 'Invoice for', ms: 'Invois untuk', zh: '发票给' },
  description: { en: 'Description', ms: 'Penerangan', zh: '描述' },
  total: { en: 'Total', ms: 'Jumlah', zh: '总计' },
  addItem: { en: 'Add Item', ms: 'Tambah Item', zh: '添加项目' },
  addItemError: { en: 'Please add at least one valid item', ms: 'Sila tambah sekurang-kurangnya satu item', zh: '请至少添加一个有效项目' },
  invoiceNotesPlaceholder: { en: 'Additional notes for invoice...', ms: 'Nota tambahan untuk invois...', zh: '发票附加备注...' },
  downloadPDF: { en: 'Download PDF', ms: 'Muat Turun PDF', zh: '下载 PDF' },
  previewInvoice: { en: 'Preview Invoice', ms: 'Pratonton Invois', zh: '预览发票' },
  sendWhatsApp: { en: 'WhatsApp', ms: 'WhatsApp', zh: 'WhatsApp' },
  sendEmail: { en: 'Send Email', ms: 'Hantar E-mel', zh: '发送邮件' },
  sending: { en: 'Sending...', ms: 'Menghantar...', zh: '发送中...' },
  emailSent: { en: 'Email sent successfully', ms: 'E-mel berjaya dihantar', zh: '邮件发送成功' },
  invoices: { en: 'Invoices', ms: 'Invois', zh: '发票' },
  downloadInvoice: { en: 'Download Invoice', ms: 'Muat Turun Invois', zh: '下载发票' },
  back: { en: 'Back', ms: 'Kembali', zh: '返回' },

  // ===== Landing Page =====
  heroTitle: { en: 'Secure Wealth Management for Small Investors', ms: 'Pengurusan Kekayaan Selamat untuk Pelabur Kecil', zh: '小额投资者的安全财富管理' },
  heroSubtitle: { en: 'Manage your deposits, track your growth, and secure your future with Malaysia\'s most transparent investment system.', ms: 'Urus deposit anda, jejaki pertumbuhan anda, dan amankan masa depan anda dengan sistem pelaburan paling telus di Malaysia.', zh: '管理您的存款，追踪您的增长，并通过马来西亚最透明的投资系统保障您的未来。' },
  getStarted: { en: 'Get Started Now', ms: 'Mula Sekarang', zh: '立即开始' },
  whyChooseUs: { en: 'Why Choose BC Investment Group?', ms: 'Kenapa Pilih BC Investment Group?', zh: '为什么选择 BC Investment Group？' },
  benefitSecure: { en: 'Maximum Security', ms: 'Keselamatan Maksimum', zh: '极致安全' },
  benefitSecureDesc: { en: 'Bank-level encryption protects your transaction history and personal data.', ms: 'Enkripsi tahap bank melindungi sejarah transaksi dan data peribadi anda.', zh: '银行级加密保护您的交易历史和个人数据。' },
  benefitEasy: { en: 'Simple & Transparent', ms: 'Mudah & Telus', zh: '简单透明' },
  benefitEasyDesc: { en: 'No complex jargon. View your balance and growth in real-time.', ms: 'Tiada jargon rumit. Lihat baki dan pertumbuhan anda secara masa nyata.', zh: '没有复杂的术语。实时查看您的余额和增长。' },
  benefitLocal: { en: 'Malaysia Focused', ms: 'Fokus Malaysia', zh: '专注马来西亚' },
  benefitLocalDesc: { en: 'Built specifically for the Malaysian market with MYR support.', ms: 'Dibina khas untuk pasaran Malaysia dengan sokongan MYR.', zh: '专门为马来西亚市场打造，支持马币。' },
  faqTitle: { en: 'Frequently Asked Questions', ms: 'Soalan Lazim', zh: '常见问题' },
  faq1Q: { en: 'Is my money safe?', ms: 'Adakah wang saya selamat?', zh: '我的钱安全吗？' },
  faq1A: { en: 'Yes, we use advanced encryption and manual verification for all sensitive transactions.', ms: 'Ya, kami menggunakan enkripsi canggih dan pengesahan manual untuk semua transaksi sensitif.', zh: '是的，我们对所有敏感交易使用先进的加密和人工验证。' },
  faq2Q: { en: 'How do I start?', ms: 'Bagaimana untuk bermula?', zh: '我该如何开始？' },
  faq2A: { en: 'Simply create an account, make your first deposit, and start tracking your growth.', ms: 'Hanya cipta akaun, buat deposit pertama anda, dan mula jejaki pertumbuhan anda.', zh: '只需创建账户，进行首次存款，然后开始追踪您的增长。' },

  // ===== System Admin Portal =====
  sysAdminPortal: { en: 'System Admin Portal', ms: 'Portal Pentadbir Sistem', zh: '系统管理门户' },
  globalOversight: { en: 'Global platform management and oversight', ms: 'Pengurusan dan pengawasan platform global', zh: '全球平台管理与监督' },
  administrators: { en: 'Administrators', ms: 'Pentadbir', zh: '管理员' },
  subAdminOversight: { en: 'Global platform management and sub-admin oversight', ms: 'Pengurusan platform global dan pengawasan sub-admin', zh: '全球平台管理与子管理员监督' },
  createNewAdmin: { en: '+ Create New Admin', ms: '+ Cipta Admin Baru', zh: '+ 创建新管理员' },
  adminLabel: { en: 'Admin', ms: 'Admin', zh: '管理员' },
  online: { en: 'Online', ms: 'Dalam Talian', zh: '在线' },
  offline: { en: 'Offline', ms: 'Luar Talian', zh: '离线' },
  disable: { en: 'Disable', ms: 'Nyahaktif', zh: '禁用' },
  enable: { en: 'Enable', ms: 'Aktifkan', zh: '启用' },
  simulatedView: { en: 'SIMULATED', ms: 'SIMULASI', zh: '模拟' },
  viewingPortal: { en: 'Portal:', ms: 'Portal:', zh: '门户：' },
  switchGlobalView: { en: 'Switch Back to Global View', ms: 'Kembali ke Paparan Global', zh: '返回全局视图' },
  deleteAdmin: { en: 'Delete', ms: 'Padam', zh: '删除管理员' },
  confirmDeleteAdmin: { en: 'Delete administrator', ms: 'Padam pentadbir', zh: '删除管理员' },
  deleteAdminWarning: { en: 'Are you sure you want to delete **{name}**? <br><br>All users managed by this admin will be reassigned to you (System Admin). This action cannot be undone.', ms: 'Adakah anda pasti mahu memadam **{name}**? <br><br>Semua pengguna yang diuruskan oleh admin ini akan ditugaskan semula kepada anda (Admin Sistem). Tindakan ini tidak boleh dikembalikan.', zh: '您确定要删除 **{name}** 吗？ <br><br>由该管理员管理的所有用户将重新分配给您（系统管理员）。此操作无法撤销。' },
  adminCreatedSuccess: { en: 'Admin created successfully', ms: 'Admin berjaya dicipta', zh: '管理员创建成功' },
  adminAccessEnabled: { en: 'Admin access enabled', ms: 'Akses admin diaktifkan', zh: '管理员访问已启用' },
  adminAccessDisabled: { en: 'Admin access disabled', ms: 'Akses admin dinyahaktifkan', zh: '管理员访问已禁用' },
  adminCreateHint: { en: 'Admins created here will start with 0 users. You can assign users to them later via User Details.', ms: 'Admin yang dicipta di sini akan bermula dengan 0 pengguna. Anda boleh menugaskan pengguna kepada mereka kemudian melalui Maklumat Pengguna.', zh: '这里创建的管理员初始用户数为 0。您可以稍后通过用户详情将用户分配给他们。' },
  accountDisabledTitle: { en: 'Account Access Disabled', ms: 'Akses Akaun Dinyahaktifkan', zh: '账户访问已禁用' },
  accountDisabledMessage: { en: 'Your account access has been disabled by the System Administrator. Please contact support for more information.', ms: 'Akses akaun anda telah dinyahaktifkan oleh Pentadbir Sistem. Sila hubungi sokongan untuk maklumat lanjut.', zh: '您的账户访问已被系统管理员禁用。请联系支持以获取更多信息。' },
};

// Get translation for a key
function t(key) {
  const entry = T[key];
  if (!entry) return key;
  return entry[currentLang] || entry['en'] || key;
}

// Switch language
function setLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('bc_invest_lang', lang);
  // Re-render the current view
  renderNavbar(!!currentUser);
  if (currentUser) {
    if (currentUser.role === 'admin') {
      renderAdminDashboard();
    } else {
      renderUserDashboard();
    }
  } else {
    renderLogin();
  }
}

// Language switcher HTML
function renderLangSwitcher() {
  return `
    <div class="lang-switcher">
      <button class="lang-btn" onclick="toggleLangMenu(event)">
        ${LANGUAGES[currentLang].flag} ${currentLang.toUpperCase()}
      </button>
      <div class="lang-dropdown" id="lang-dropdown">
        ${Object.entries(LANGUAGES).map(([code, info]) => `
          <div class="lang-option ${code === currentLang ? 'active' : ''}" onclick="setLanguage('${code}')">
            ${info.flag} ${info.label}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function toggleLangMenu(e) {
  e.stopPropagation();
  const dropdown = document.getElementById('lang-dropdown');
  dropdown.classList.toggle('active');
  // Close on next click anywhere
  setTimeout(() => {
    document.addEventListener('click', function closeLang() {
      dropdown.classList.remove('active');
      document.removeEventListener('click', closeLang);
    });
  }, 10);
}
