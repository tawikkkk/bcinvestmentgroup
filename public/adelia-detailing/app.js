const { createApp } = Vue;

createApp({
    data() {
        return {
            darkMode: true, // Default to dark mode for BCIG theme
            sidebarCollapsed: false,
            isLoggedIn: false, 
            isAdmin: false,
            currentView: 'dashboard',
            searchQuery: '',
            locale: 'en',
            translations: {
                en: {
                    dashboard: 'Dashboard', sales: 'Transactions', 'car-types': 'Car Types', services: 'Services',
                    workers: 'Staff Management', stock: 'Inventory', categories: 'Service Categories', salaries: 'Salary Reports',
                    all_cars: 'Total Cars (Month)', sales_month: 'Total Sales (Month)', top_service: 'Top Service', top_staff: 'Top Staff',
                    add_new: 'Add New', edit: 'Edit', delete: 'Delete', cancel: 'Cancel', save: 'Save',
                    worker_name: 'Worker Name', handled: 'Cars Handled', total_salary: 'Total Salary',
                    select_car: 'Select Car Model', select_service: 'Select Services', select_workers: 'Assign Workers',
                    complete_tx: 'Complete Transaction', total: 'Total', active: 'Active', resigned: 'Resigned',
                    logout: 'Logout', welcome: 'Welcome back, Admin!', language: 'Language',
                    sales_trend: 'Sales Distribution', recent_tx: 'Recent Transactions',
                    confirm_del: 'Confirm Deletion', confirm_msg: 'Are you sure you want to delete this?',
                    no_data: 'No Data Available'
                },
                ms: {
                    dashboard: 'Papan Pemuka', sales: 'Transaksi', 'car-types': 'Jenis Kenderaan', services: 'Perkhidmatan',
                    workers: 'Pengurusan Staf', stock: 'Inventori', categories: 'Kategori Servis', salaries: 'Laporan Gaji',
                    all_cars: 'Jumlah Kereta (Bulan)', sales_month: 'Jumlah Jualan (Bulan)', top_service: 'Servis Popular', top_staff: 'Staf Terbaik',
                    add_new: 'Tambah Baru', edit: 'Kemaskini', delete: 'Padam', cancel: 'Batal', save: 'Simpan',
                    worker_name: 'Nama Pekerja', handled: 'Bil. Kereta', total_salary: 'Jumlah Gaji',
                    select_car: 'Pilih Model Kereta', select_service: 'Pilih Perkhidmatan', select_workers: 'Pilih Pekerja',
                    complete_tx: 'Selesaikan Transaksi', total: 'Jumlah', active: 'Aktif', resigned: 'Meletak Jawatan',
                    logout: 'Log Keluar', welcome: 'Selamat datang, Admin!', language: 'Bahasa',
                    sales_trend: 'Agihan Jualan', recent_tx: 'Transaksi Terkini',
                    confirm_del: 'Sahkan Padam', confirm_msg: 'Adakah anda pasti mahu memadam ini?',
                    no_data: 'Tiada Data'
                }
            },
            
            loginForm: { email: '', password: '' },
            isLoggingIn: false,
            loginError: '',
            
            // App Core Data
            stats: {
                totalSalesMonth: 0,
                totalCarsMonth: 0,
                topService: { nama_service: '...' },
                topWorker: { nama: '...' },
                salesByDay: [],
                salesByService: []
            },
            
            transactions: [],
            carTypes: [],
            services: [],
            workers: [],
            stocks: [],
            categories: [],
            salaries: [],
            
            // POS State
            showPOS: false,
            posData: {
                car_type: null,
                selected_services: [],
                worker_ids: []
            },
            
            showModal: false,
            isEditing: false,
            form: {},
            stockUpdateVal: 0,
            deleteModal: { show: false, type: '', id: null },
            salaryFilter: { month: new Date().getMonth() + 1, year: new Date().getFullYear() },
            
            notification: null,
            
            menuItems: [
                { id: 'dashboard', label: 'Dashboard', icon: 'fas fa-chart-line', path: '/dashboard' },
                { id: 'sales', label: 'Transactions', icon: 'fas fa-receipt', path: '/transactions' },
                { id: 'car-types', label: 'Car Types', icon: 'fas fa-car', path: '/cartype' },
                { id: 'services', label: 'Services', icon: 'fas fa-concierge-bell', path: '/services' },
                { id: 'workers', label: 'Staff Management', icon: 'fas fa-users-cog', path: '/staff' },
                { id: 'stock', label: 'Inventory', icon: 'fas fa-boxes-stacked', path: '/inventory' },
                { id: 'categories', label: 'Service Categories', icon: 'fas fa-tags', path: '/category' },
                { id: 'salaries', label: 'Salary Reports', icon: 'fas fa-file-invoice-dollar', path: '/reports' }
            ],
            
            salesChart: null
        };
    },
    
    computed: {
        currentTitle() {
            const item = this.menuItems.find(m => m.id === this.currentView);
            return item ? this.t(item.id) : 'Adelia Detailing';
        },
        
        todayDate() {
            return new Date().toLocaleDateString('en-MY', { 
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
            });
        },
        
        filteredItems() {
            let list = [];
            if (this.currentView === 'sales') list = this.transactions;
            else if (this.currentView === 'car-types') list = this.carTypes;
            else if (this.currentView === 'services') list = this.services;
            else if (this.currentView === 'workers') list = this.workers;
            else if (this.currentView === 'stock') list = this.stocks;
            else if (this.currentView === 'categories') list = this.categories;
            else if (this.currentView === 'salaries') list = this.salaries;
            
            if (!this.searchQuery) return list;
            
            const q = this.searchQuery.toLowerCase();
            return list.filter(item => {
                return Object.values(item).some(val => 
                    String(val).toLowerCase().includes(q)
                );
            });
        },
        
        columns() {
            switch(this.currentView) {
                case 'car-types': return [
                    { key: 'nama_jenis_kereta', label: 'Car Type' },
                    { key: 'kategori', label: 'Category' },
                    { key: 'harga_default', label: 'Base Price (RM)' }
                ];
                case 'services': return [
                    { key: 'nama_service', label: 'Service Name' },
                    { key: 'category_name', label: 'Category' },
                    { key: 'base_harga', label: 'Price (RM)' }
                ];
                case 'categories': return [
                    { key: 'id', label: 'ID' },
                    { key: 'nama_kategori', label: 'Category Name' }
                ];
                default: return [];
            }
        },
        
        calculatePOSTotal() {
            if (this.posData.service_type === 'Carwash') {
                let base = this.posData.car_type ? this.posData.car_type.harga_default : 0;
                let services = this.posData.selected_services.reduce((sum, s) => sum + (s.base_harga * (s.quantity || 1)), 0);
                return base + services;
            } else {
                let rate = this.posData.carpet_thickness === 'Thin' ? 1.2 : 1.4;
                return (this.posData.sqft || 0) * rate;
            }
        },
        
        isPOSValid() {
            if (this.posData.service_type === 'Carwash') {
                return this.posData.car_type && this.posData.worker_ids.length > 0;
            } else {
                return this.posData.sqft > 0 && this.posData.worker_ids.length > 0;
            }
        }
    },
    
    methods: {
        t(key) {
            if (!this.translations || !this.translations[this.locale]) return key;
            return this.translations[this.locale][key] || key;
        },

        // Router Implementation
        initRouter() {
            const path = window.location.pathname.replace('/adelia-detailing', '');
            const activeItem = this.menuItems.find(item => path.startsWith(item.path));
            
            if (activeItem) {
                this.currentView = activeItem.id;
            } else if (path === '/' || path === '') {
                this.navigate('/dashboard', 'dashboard');
            }
        },

        navigate(path, viewId) {
            this.currentView = viewId;
            const fullPath = '/adelia-detailing' + path;
            window.history.pushState({ viewId }, '', fullPath);
            this.fetchData();
        },

        async fetchData() {
            try {
                const endpoints = [
                    '/api/adelia/stats',
                    '/api/adelia/transactions',
                    '/api/adelia/car-types',
                    '/api/adelia/services',
                    '/api/adelia/workers',
                    '/api/adelia/stocks',
                    '/api/adelia/categories'
                ];

                const results = await Promise.all(endpoints.map(url => 
                    fetch(url).then(async r => {
                        if (!r.ok) {
                            const errText = await r.text();
                            throw new Error(`Fetch error ${r.status}: ${errText.substring(0, 100)}`);
                        }
                        return r.json();
                    })
                ));
                
                this.stats = results[0];
                this.transactions = results[1];
                this.carTypes = results[2];
                this.services = results[3];
                this.workers = results[4];
                this.stocks = results[5];
                this.categories = results[6];
                
                await this.fetchSalaries();
                
                this.$nextTick(() => {
                    this.initChart();
                });
            } catch (err) {
                console.error('FetchData error:', err);
                this.notify('Failed to load data: ' + err.message, 'danger');
            }
        },

        async fetchSalaries(month, year) {
            try {
                const now = new Date();
                const m = month || (now.getMonth() + 1);
                const y = year || now.getFullYear();
                const res = await fetch(`/api/adelia/reports/salaries?month=${m}&year=${y}`);
                this.salaries = await res.json();
            } catch (err) {
                console.error('FetchSalaries error:', err);
            }
        },
        
        initChart() {
            const ctx = document.getElementById('salesChart')?.getContext('2d');
            if (!ctx) return;
            
            if (this.salesChart) this.salesChart.destroy();
            
            const labels = this.stats.salesByService.map(d => d.name);
            const data = this.stats.salesByService.map(d => d.value);
            
            this.salesChart = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: labels,
                    datasets: [{
                        data: data,
                        backgroundColor: [
                            '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'
                        ],
                        borderWidth: 0,
                        hoverOffset: 10
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '70%',
                    plugins: {
                        legend: {
                            display: true,
                            position: 'right',
                            labels: {
                                color: this.darkMode ? '#e4e4e7' : '#3f3f46',
                                usePointStyle: true,
                                padding: 20
                            }
                        }
                    }
                }
            });
        },
        
        formatDate(dateStr) {
            return new Date(dateStr).toLocaleDateString('en-MY', { 
                day: '2-digit', month: 'short', year: 'numeric' 
            });
        },
        
        formatTime(dateStr) {
            return new Date(dateStr).toLocaleTimeString('en-MY', { 
                hour: '2-digit', minute: '2-digit' 
            });
        },
        
        // POS Methods
        openPOS() {
            this.posStep = 0; // 0: Select Type, 1: Details, 2: Workers
            this.posData = { 
                service_type: 'Carwash',
                car_type: null,
                selected_services: [],
                worker_ids: [],
                carpet_size: 'Small',
                carpet_thickness: 'Thin',
                sqft: 0,
                delivery_method: 'Pickup'
            };
            this.showPOS = true;
        },

        setPOSServiceType(type) {
            this.posData.service_type = type;
            this.posStep = 1;
        },
        
        togglePOSService(service) {
            const index = this.posData.selected_services.findIndex(s => s.id === service.id);
            if (index > -1) {
                this.posData.selected_services.splice(index, 1);
            } else {
                this.posData.selected_services.push({ ...service, quantity: 1 });
            }
        },
        
        isServiceSelected(service) {
            return this.posData.selected_services.some(s => s.id === service.id);
        },
        
        togglePOSWorker(workerId) {
            const index = this.posData.worker_ids.indexOf(workerId);
            if (index > -1) {
                this.posData.worker_ids.splice(index, 1);
            } else {
                this.posData.worker_ids.push(workerId);
            }
        },
        
        async submitTransaction() {
            const payload = {
                service_type: this.posData.service_type,
                car_type_id: this.posData.car_type?.id || null,
                worker_ids: this.posData.worker_ids,
                services: this.posData.selected_services.map(s => ({ 
                    id: s.id, 
                    price: s.base_harga,
                    quantity: s.quantity || 1
                })),
                carpet_size: this.posData.carpet_size,
                carpet_thickness: this.posData.carpet_thickness,
                measurement_sqft: this.posData.sqft,
                delivery_method: this.posData.delivery_method,
                total_price: this.calculatePOSTotal
            };
            
            try {
                const res = await fetch('/api/adelia/transactions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const data = await res.json();
                
                if (data.success) {
                    this.notify('Transaction completed successfully!', 'success');
                    this.showPOS = false;
                    this.fetchData();
                }
            } catch (err) {
                this.notify('Error processing transaction', 'danger');
            }
        },
        
        // Management Methods
        addItem() {
            this.isEditing = false;
            // Initialize empty form based on current view
            this.form = {};
            if (this.currentView === 'car-types') {
                this.form = { nama_jenis_kereta: '', kategori: 'Small', harga_default: 0 };
            } else if (this.currentView === 'services') {
                this.form = { nama_service: '', category_id: this.categories[0]?.id, base_harga: 0 };
            } else if (this.currentView === 'workers') {
                this.form = { nama: '', no_phone: '', jenis_gaji: 'per_kereta', gaji_per_kereta: 0, gaji_bulanan: 0 };
            } else if (this.currentView === 'categories') {
                this.form = { nama_kategori: '' };
            } else if (this.currentView === 'salaries') {
                this.form = { 
                    worker_id: this.workers[0]?.id, 
                    type: 'Bonus', 
                    amount: 0, 
                    remarks: '',
                    month: this.salaryFilter.month,
                    year: this.salaryFilter.year 
                };
            }
            this.showModal = true;
        },

        getMonthName(m) {
            const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
            return months[m - 1];
        },
        
        editItem(item) {
            this.isEditing = true;
            this.form = { ...item };
            this.stockUpdateVal = 0;
            this.showModal = true;
        },
        
        async saveForm() {
            // Special cases
            if (this.currentView === 'stock') {
                const newQty = (this.form.quantity || 0) + this.stockUpdateVal;
                try {
                    await fetch(`/api/adelia/stocks/${this.form.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ quantity: newQty })
                    });
                    this.notify('Stock updated', 'success');
                    this.showModal = false;
                    this.fetchData();
                } catch (err) {
                    this.notify('Failed to update stock', 'danger');
                }
                return;
            }

            // Salaries view actually interacts with adjustments
            let endpoint = this.currentView;
            if (endpoint === 'salaries') endpoint = 'salary_adjustments';

            const method = this.isEditing ? 'PUT' : 'POST';
            const url = this.isEditing ? `/api/adelia/${endpoint}/${this.form.id}` : `/api/adelia/${endpoint}`;
            
            try {
                const res = await fetch(url, {
                    method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(this.form)
                });
                const data = await res.json();
                
                if (data.success) {
                    this.notify(`${this.currentTitle} ${this.isEditing ? 'updated' : 'added'}!`, 'success');
                    this.showModal = false;
                    this.fetchData();
                }
            } catch (err) {
                this.notify('Error saving data', 'danger');
            }
        },

        confirmDelete(type, id) {
            this.deleteModal = { show: true, type, id };
        },

        async executeDelete() {
            try {
                const res = await fetch(`/api/adelia/${this.deleteModal.type}/${this.deleteModal.id}`, {
                    method: 'DELETE'
                });
                const data = await res.json();
                if (data.success) {
                    this.notify('Item deleted successfully', 'success');
                    this.deleteModal.show = false;
                    this.fetchData();
                }
            } catch (err) {
                this.notify('Failed to delete item', 'danger');
            }
        },
        
        async login() {
            if (!this.loginForm.email || !this.loginForm.password) {
                this.loginError = 'Please enter both email and password';
                return;
            }
            
            this.isLoggingIn = true;
            this.loginError = '';
            
            try {
                const res = await fetch('/api/adelia/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(this.loginForm)
                });
                const data = await res.json();
                
                if (data.success) {
                    this.isLoggedIn = true;
                    this.isAdmin = true;
                    localStorage.setItem('adelia_session', JSON.stringify({
                        email: data.user.email,
                        timestamp: new Date().getTime()
                    }));
                    this.notify('Welcome back, Admin!', 'success');
                    this.fetchData();
                } else {
                    this.loginError = 'Invalid email or password';
                }
            } catch (err) {
                this.loginError = 'Connection error. Please try again.';
            } finally {
                this.isLoggingIn = false;
            }
        },
        
        logout() {
            this.isLoggedIn = false;
            this.isAdmin = false;
            localStorage.removeItem('adelia_session');
            this.notify('Logged out successfully', 'info');
        },
        
        checkSession() {
            const session = localStorage.getItem('adelia_session');
            if (session) {
                const data = JSON.parse(session);
                // Simple 24h session expiry check
                const now = new Date().getTime();
                if (now - data.timestamp < 24 * 60 * 60 * 1000) {
                    this.isLoggedIn = true;
                    this.isAdmin = true;
                    return true;
                } else {
                    localStorage.removeItem('adelia_session');
                }
            }
            return false;
        },
        
        notify(message, type = 'info') {
            this.notification = { message, type };
            setTimeout(() => this.notification = null, 3000);
        },

        toggleLocale() {
            this.locale = this.locale === 'en' ? 'ms' : 'en';
        }
    },
    
    mounted() {
        if (this.checkSession()) {
            this.initRouter();
            window.onpopstate = () => this.initRouter();
            this.fetchData();
            
            // Auto refresh stats every minute
            setInterval(() => {
                if (this.isLoggedIn) this.fetchData();
            }, 60000);
        }
        
        // Dark mode check
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            this.darkMode = true;
        }
    }
}).mount('#app');
