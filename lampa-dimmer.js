(function () {
    'use strict';

    if (window.__lampa_dimmer_loaded) return;
    window.__lampa_dimmer_loaded = true;

    var STORAGE_ENABLE = 'screen_dimmer_enable';
    var STORAGE_LEVEL  = 'screen_dimmer_level';
    var STORAGE_MODE   = 'screen_dimmer_mode';

    var LEVELS = {
        '0.05': '5%',
        '0.1':  '10%',
        '0.15': '15%',
        '0.2':  '20%',
        '0.25': '25%',
        '0.3':  '30%',
        '0.4':  '40%',
        '0.5':  '50%',
        '0.6':  '60%',
        '0.7':  '70%',
        '0.8':  '80%',
        '0.85': '85%',
        '0.9':  '90%',
        '0.95': '95%'
    };

    var MODES = {
        'always': 'Везде в Lampa',
        'player': 'Только в плеере'
    };

    var overlay = null;
    var inPlayer = false;

    function getOverlayContainer() {
        var fs = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement;
        if (fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'IFRAME') return fs;
        return document.body || document.documentElement;
    }

    function ensureOverlay() {
        var container = getOverlayContainer();
        if (!container) return null;

        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'lampa-screen-dimmer';
            overlay.style.cssText = [
                'position: fixed',
                'top: 0',
                'left: 0',
                'right: 0',
                'bottom: 0',
                'width: 100%',
                'height: 100%',
                'background: #000',
                'opacity: 0',
                'pointer-events: none',
                'z-index: 2147483647',
                'transition: opacity 0.2s ease'
            ].join(';');
        }

        if (overlay.parentNode !== container) {
            container.appendChild(overlay);
        }

        return overlay;
    }

    function isEnabled() {
        if (!window.Lampa || !Lampa.Storage) return false;
        return !!Lampa.Storage.field(STORAGE_ENABLE);
    }

    function getLevel() {
        if (!window.Lampa || !Lampa.Storage) return '0.3';
        var val = String(Lampa.Storage.get(STORAGE_LEVEL, '0.3'));
        return LEVELS[val] ? val : '0.3';
    }

    function getMode() {
        if (!window.Lampa || !Lampa.Storage) return 'always';
        var val = String(Lampa.Storage.get(STORAGE_MODE, 'always'));
        return MODES[val] ? val : 'always';
    }

    function applyDimmer() {
        var el = ensureOverlay();
        if (!el) return;
        var active = isEnabled() && (getMode() === 'always' || inPlayer);
        el.style.opacity = active ? getLevel() : '0';
    }

    function getSubtitle() {
        if (!isEnabled()) return 'Выключено';
        return (LEVELS[getLevel()] || '30%') + ' • ' + (MODES[getMode()] || '');
    }

    function addSettings() {
        if (!window.Lampa || !Lampa.SettingsApi || !Lampa.SettingsApi.addComponent || !Lampa.SettingsApi.addParam) return;

        Lampa.SettingsApi.addComponent({
            component: 'screen_dimmer',
            name: 'Тонировка экрана',
            icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
        });

        Lampa.SettingsApi.addParam({
            component: 'screen_dimmer',
            param: { name: STORAGE_ENABLE, type: 'trigger', default: false },
            field: {
                name: 'Включить тонировку',
                description: 'Затемнение экрана поверх интерфейса и плеера'
            },
            onChange: applyDimmer
        });

        Lampa.SettingsApi.addParam({
            component: 'screen_dimmer',
            param: { name: STORAGE_LEVEL, type: 'select', values: LEVELS, default: '0.3' },
            field: {
                name: 'Степень затемнения',
                description: 'Чем больше процент, тем темнее экран'
            },
            onChange: applyDimmer
        });

        Lampa.SettingsApi.addParam({
            component: 'screen_dimmer',
            param: { name: STORAGE_MODE, type: 'select', values: MODES, default: 'always' },
            field: {
                name: 'Режим работы',
                description: 'Затемнять всю Lampa или только при воспроизведении видео'
            },
            onChange: applyDimmer
        });
    }

    function addPlayerMenu() {
        if (!window.Lampa || !Lampa.Select || !Lampa.Select.listener || !Lampa.Select.listener.follow || !Lampa.Select.show) return;

        Lampa.Select.listener.follow('preshow', function (event) {
            var parent = event && event.active;
            var items = parent && parent.items;
            if (!Array.isArray(items)) return;

            var hasSize = items.some(function (i) { return i && i.method === 'size'; });
            var hasSpeed = items.some(function (i) { return i && i.method === 'speed'; });
            if (!hasSize || !hasSpeed) return;

            var existing = null;
            for (var k = 0; k < items.length; k++) {
                if (items[k] && items[k].dimmerMenu) {
                    existing = items[k];
                    break;
                }
            }

            if (existing) {
                existing.subtitle = getSubtitle();
                return;
            }

            items.push({
                title: 'Тонировка экрана',
                subtitle: getSubtitle(),
                dimmerMenu: true,
                onSelect: function () {
                    function showDimmerMenu() {
                        var currentMode = getMode();
                        var menuItems = [
                            {
                                title: 'Выключено',
                                value: 'off',
                                selected: !isEnabled()
                            },
                            {
                                title: 'Режим: ' + (MODES[currentMode] || ''),
                                subtitle: 'Нажмите, чтобы переключить (Везде / Только в плеере)',
                                value: 'toggle_mode'
                            }
                        ];

                        Object.keys(LEVELS).forEach(function (val) {
                            menuItems.push({
                                title: 'Затемнение ' + LEVELS[val],
                                value: val,
                                selected: isEnabled() && getLevel() === val
                            });
                        });

                        Lampa.Select.show({
                            title: 'Тонировка экрана',
                            items: menuItems,
                            onSelect: function (item) {
                                if (item.value === 'toggle_mode') {
                                    var nextMode = getMode() === 'always' ? 'player' : 'always';
                                    Lampa.Storage.set(STORAGE_MODE, nextMode);
                                    applyDimmer();
                                    showDimmerMenu();
                                    return;
                                }

                                if (item.value === 'off') {
                                    Lampa.Storage.set(STORAGE_ENABLE, false);
                                } else {
                                    Lampa.Storage.set(STORAGE_ENABLE, true);
                                    Lampa.Storage.set(STORAGE_LEVEL, item.value);
                                }

                                applyDimmer();
                                Lampa.Select.show(parent);
                            },
                            onBack: function () {
                                Lampa.Select.show(parent);
                            }
                        });
                    }

                    showDimmerMenu();
                }
            });
        });
    }

    function init() {
        ensureOverlay();
        addSettings();
        addPlayerMenu();
        applyDimmer();

        if (window.Lampa && Lampa.Player && Lampa.Player.listener && Lampa.Player.listener.follow) {
            Lampa.Player.listener.follow('start', function () {
                inPlayer = true;
                applyDimmer();
            });
            Lampa.Player.listener.follow('destroy', function () {
                inPlayer = false;
                applyDimmer();
            });
        }

        document.addEventListener('fullscreenchange', applyDimmer);
        document.addEventListener('webkitfullscreenchange', applyDimmer);
    }

    if (window.appready) init();
    else if (window.Lampa && Lampa.Listener && Lampa.Listener.follow) {
        Lampa.Listener.follow('app', function (event) {
            if (event && event.type === 'ready') init();
        });
    }
})();
