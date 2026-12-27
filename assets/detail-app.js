const { createApp, ref, nextTick, onMounted, onUnmounted } = Vue;
    const { ElMessage } = ElementPlus;
    const app = createApp({
        setup() {
            const elementOpacity = ref(0);
            const keyword = ref(siteData.keyword || '');
            const selectedDisk = ref(String(siteData.selectedDisk ?? ''));
            const categoryId = siteData.categoryId;
            const qcodeVisible = ref(false);
            const layerVisible = ref(false);
            const content = ref('');
            const load = ref(false);
            const drawer = ref(false);
            const currentTheme = ref('red');
            const showThemeDropdown = ref(false);
            const switchTheme = theme => {
                if (!['red', 'blue', 'green', 'dark'].includes(theme)) return;
                currentTheme.value = theme;
                document.body.dataset.siteTheme = theme;
                showThemeDropdown.value = false;
                try { localStorage.setItem('site-theme', theme); } catch (error) {}
            };
            const closeThemeDropdown = event => {
                if (!event.target.closest('.theme-switcher')) showThemeDropdown.value = false;
            };
            const filtersOpen = ref(false);
            const menuPath = window.location.pathname;
            const activeMenu = /^\/(?:hot(?:\.html)?|index\/index\/hot)\/?$/.test(menuPath) ? 'hot'
                : /^\/(?:latest(?:\.html)?|index\/index\/latest)\/?$/.test(menuPath) ? 'latest'
                : /^\/(?:contact(?:\.html)?|index\/index\/contact)\/?$/.test(menuPath) ? 'contact' : 'search';
            const dialogUrl = ref(false);
            const dialogLoading = ref(false);
            const dialogItem = ref({});
            const pc_type = ref(0);
            const is_m = ref(false);
            const rankList = ref([]);
            const total_result = ref(0);
            const resourceItems = siteData.resourceItems || [];
            const resourceDetail = siteData.resourceDetail || {};
            const showMessage = (message, type = 'info') => ElMessage({ message, type });
            const saveBtn = async () => {
                const value = String(content.value || '').trim();
                if (!value) return showMessage('请输入你想看的资源信息', 'warning');
                if (load.value) return;
                load.value = true;
                try {
                    const response = await axios.post('/api/tool/feedback', { content: value });
                    showMessage(response.data.message || '提交完成', response.data.code === 200 ? 'success' : 'error');
                    if (response.data.code === 200) { layerVisible.value = false; content.value = ''; }
                } catch (error) { showMessage('提交失败，请稍后重试', 'error'); }
                finally { load.value = false; }
            };
            const searchUrl = (value, page = 1, category = '', disk = selectedDisk.value) => {
                const params = new URLSearchParams();
                params.set('q', String(value || '').trim());
                if (Number(page) > 1) params.set('page', String(page));
                if (category !== '' && Number(category) > 0) params.set('cate', String(category));
                if (['0', '1', '2', '3', '4'].includes(String(disk))) params.set('disk', String(disk));
                const query = params.toString();
                return '/?' + query;
            };
            const searchBtn = () => {
                const value = String(keyword.value || '').trim();
                if (!value) return showMessage('请输入你要搜索的内容', 'warning');
                window.location.assign(searchUrl(value));
            };
            const changeBtn = page => window.location.assign(searchUrl(siteData.keyword, page, siteData.categoryId));
            const selectBtn = () => { if (is_m.value) filtersOpen.value = !filtersOpen.value; };
            const handleScroll = () => {
                const scrollTop = window.scrollY || document.documentElement.scrollTop;
                elementOpacity.value = Math.max(0, Math.min((scrollTop - 50) / 100, 1));
            };
            const handleDeviceType = () => {
                is_m.value = window.matchMedia('(max-width: 768px)').matches;
                pc_type.value = is_m.value ? 1 : Number(siteData.pcType || 0);
                if (!is_m.value) filtersOpen.value = false;
            };
            const escapeHtml = value => String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            })[character]);
            const highlightTitle = title => {
                const value = String(title || '');
                const query = String(siteData.keyword || '').trim();
                if (!query) return escapeHtml(value);
                const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                return value.split(new RegExp('(' + escaped + ')', 'gi')).map((part, index) =>
                    index % 2 ? '<mark>' + escapeHtml(part) + '</mark>' : escapeHtml(part)
                ).join('');
            };
            const copyText = async (event, item) => {
                if (event) event.preventDefault();
                if (!item) return;
                let text = '标题：' + (item.title || '') + '\n链接：' + (item.url || '');
                if (item.code) text += '\n提取码：' + item.code;
                text += '\n由【' + siteData.appName + ' ' + window.location.hostname + '】提供网盘分享链接';
                const previousFocus = document.activeElement;
                try {
                    if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard fallback');
                    await navigator.clipboard.writeText(text);
                    showMessage('复制成功', 'success');
                } catch (error) {
                    const textArea = document.createElement('textarea');
                    textArea.value = text;
                    textArea.setAttribute('readonly', '');
                    Object.assign(textArea.style, { position: 'fixed', top: '0', left: '-9999px' });
                    document.body.appendChild(textArea);
                    textArea.select();
                    try {
                        if (!document.execCommand('copy')) throw new Error('copy');
                        showMessage('复制成功', 'success');
                    } catch (copyError) { showMessage('复制失败，请手动复制链接和提取码', 'error'); }
                    finally {
                        textArea.remove();
                        if (previousFocus && previousFocus.focus) previousFocus.focus({ preventScroll: true });
                    }
                }
            };
            const safeResourceUrl = value => {
                try {
                    const url = new URL(String(value || ''));
                    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
                } catch (error) { return ''; }
            };
            const openResource = async item => {
                if (!item) return;
                const url = safeResourceUrl(item.url);
                if (!url) return showMessage('资源链接无效，请联系管理员更新', 'error');
                if (pc_type.value === 1) {
                    const anchor = document.createElement('a');
                    anchor.href = url; anchor.target = '_blank'; anchor.rel = 'noopener noreferrer';
                    document.body.appendChild(anchor); anchor.click(); anchor.remove();
                    return;
                }
                dialogItem.value = Object.assign({}, item, { showUrl: url });
                dialogUrl.value = true;
                await nextTick();
                const container = document.getElementById('qrcode');
                if (!container || !dialogUrl.value) return;
                container.replaceChildren();
                try { container.appendChild(qrcanvas.qrcanvas({ data: url, size: 180 })); }
                catch (error) { showMessage('二维码生成失败，可复制资源链接后打开', 'warning'); }
            };
            onMounted(() => {
                try { switchTheme(localStorage.getItem('site-theme') || 'red'); } catch (error) { switchTheme('red'); }
                handleDeviceType(); handleScroll();
                window.addEventListener('scroll', handleScroll, { passive: true });
                window.addEventListener('resize', handleDeviceType);
                document.addEventListener('click', closeThemeDropdown);
            });
            onUnmounted(() => {
                window.removeEventListener('scroll', handleScroll);
                window.removeEventListener('resize', handleDeviceType);
                document.removeEventListener('click', closeThemeDropdown);
            });
            return { elementOpacity, keyword, selectedDisk, categoryId, qcodeVisible, layerVisible, content, saveBtn, searchBtn, searchUrl, changeBtn, copyText, drawer, activeMenu,
                selectBtn, filtersOpen, is_m, dialogUrl, dialogLoading, dialogItem, pc_type,
                resourceItems, resourceDetail, openResource, highlightTitle, rankList, total_result,
                currentTheme, showThemeDropdown, switchTheme };
        }
    }).use(ElementPlus).mount('#app');
