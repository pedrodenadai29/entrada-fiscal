(() => {
  'use strict';

  const CONFIG = Object.freeze({
    storageKey: 'controle_entradas_fiscais_estado_v3',
    previousStorageKey: 'fiscalflow_state_v2',
    legacyStorageKey: 'controle_entradas_fiscais_v1',
    authSessionKey: 'controle_entradas_fiscais_sessao_v1',
    schemaVersion: 3,
    pageSize: 12,
    searchDebounceMs: 180,
    chartResizeDebounceMs: 180,
    toastDurationMs: 4800,
    heartbeatIntervalMs: 60_000,
    idleTimeoutMs: 30 * 60 * 1000,
    activityPersistThrottleMs: 5_000
  });

  const UNITS = Object.freeze({
    sjrp: Object.freeze({ id: 'sjrp', name: 'São José do Rio Preto', code: 'SJRP' }),
    mirassol: Object.freeze({ id: 'mirassol', name: 'Mirassol', code: 'MIR' }),
    votuporanga: Object.freeze({ id: 'votuporanga', name: 'Votuporanga', code: 'VOT' })
  });

  const FULL_APP_VIEWS = Object.freeze(['dashboard', 'gate', 'warehouse', 'purchases', 'traceability', 'analytics', 'settings']);

  const ACCESS_PROFILES = Object.freeze({
    portaria: Object.freeze({
      id: 'portaria',
      label: 'Portaria',
      views: Object.freeze(['gate']),
      permissions: Object.freeze(['gate_operate']),
      defaultView: 'gate',
      canUseGlobalSearch: false
    }),
    almoxarifado: Object.freeze({
      id: 'almoxarifado',
      label: 'Almoxarifado',
      views: FULL_APP_VIEWS,
      permissions: Object.freeze(['warehouse_operate', 'sla_manage', 'export_data']),
      defaultView: 'warehouse',
      canUseGlobalSearch: true
    }),
    compras: Object.freeze({
      id: 'compras',
      label: 'Compras',
      views: FULL_APP_VIEWS,
      permissions: Object.freeze(['purchase_treat', 'export_data']),
      defaultView: 'purchases',
      canUseGlobalSearch: true
    }),
    fiscal: Object.freeze({
      id: 'fiscal',
      label: 'Fiscal',
      views: FULL_APP_VIEWS,
      permissions: Object.freeze(['gate_operate', 'settings_manage', 'export_data']),
      defaultView: 'dashboard',
      canUseGlobalSearch: true
    })
  });

  const USERS = Object.freeze(
    (window.CONTROLE_ENTRADAS_FISCAIS_CONFIG?.users || [])
      .filter(user => user && String(user.username || '').trim() && String(user.password || ''))
      .map(user => Object.freeze({ ...user }))
  );

  const UF_CODES = Object.freeze({
    '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO',
    '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL',
    '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR',
    '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF'
  });

  const STATUS = Object.freeze({
    entry_registered: Object.freeze({ label: 'Na fila do Almoxarifado', short: 'Na fila do Almoxarifado', order: 1, color: 'var(--color-warning)' }),
    receiving: Object.freeze({ label: 'Em conferência no Almoxarifado', short: 'Em conferência no Almoxarifado', order: 2, color: 'var(--color-brand-600)' }),
    awaiting_double_check: Object.freeze({ label: 'Aguardando segundo check', short: 'Aguardando segundo check', order: 4, color: 'var(--color-purple)' }),
    return_awaiting_double_check: Object.freeze({ label: 'Devolução aguardando segundo check', short: 'Devolução aguardando segundo check', order: 5, color: '#b24687' }),
    completed: Object.freeze({ label: 'Concluída', short: 'Concluída', order: 6, color: 'var(--color-success)' }),
    returned: Object.freeze({ label: 'Devolução concluída', short: 'Devolução concluída', order: 7, color: '#c84f96' }),
    divergence: Object.freeze({ label: 'Em tratativa com Compras', short: 'Em tratativa com Compras', order: 3, color: 'var(--color-danger)' })
  });

  const DASHBOARD_STATUS_LABELS = Object.freeze({
    entry_registered: 'Na fila do Almoxarifado',
    receiving: 'Em conferência no Almoxarifado',
    awaiting_double_check: 'Aguardando segundo check',
    return_awaiting_double_check: 'Devolução · aguardando segundo check',
    completed: 'Concluída',
    returned: 'Devolução concluída',
    divergence: 'Em tratativa com Compras'
  });

  const DEFAULT_OCCURRENCE_TYPES = Object.freeze([
    Object.freeze({ id: 'divergence', label: 'NF ou material divergente' }),
    Object.freeze({ id: 'incomplete', label: 'Material incompleto' }),
    Object.freeze({ id: 'document', label: 'Documentação pendente' }),
    Object.freeze({ id: 'damage', label: 'Avaria' }),
    Object.freeze({ id: 'refused', label: 'Entrada recusada' }),
    Object.freeze({ id: 'other', label: 'Outro' })
  ]);

  const AppState = {
    data: null,
    currentUser: null,
    activeView: 'dashboard',
    viewUnitId: 'sjrp',
    warehouseFilter: 'open',
    warehouseSearch: '',
    purchasesFilter: 'pending',
    purchasesSearch: '',
    trace: {
      search: '',
      status: 'all',
      dateFrom: '',
      dateTo: '',
      sort: 'newest',
      page: 1
    },
    analyticsPeriod: 7,
    detailInvoiceId: null,
    confirmAction: null,
    lastActivityAt: 0,
    deferChartRendering: false,
    currentDayKey: null
  };

  const AccessControl = Object.freeze({
    getProfile(user = AppState.currentUser) {
      const profileId = user?.profile;
      return ACCESS_PROFILES[profileId] || ACCESS_PROFILES.fiscal;
    },

    getAllowedViews(user = AppState.currentUser) {
      return this.getProfile(user).views;
    },

    canAccessView(viewName, user = AppState.currentUser) {
      return this.getAllowedViews(user).includes(viewName);
    },

    getDefaultView(user = AppState.currentUser) {
      return this.getProfile(user).defaultView || 'dashboard';
    },

    can(permission, user = AppState.currentUser) {
      const permissions = this.getProfile(user).permissions || [];
      return permissions.includes('*') || permissions.includes(permission);
    },

    require(permission, message = 'Seu perfil não possui permissão para esta ação.') {
      if (this.can(permission)) return true;
      UI.toast('warning', 'Acesso restrito', message);
      return false;
    },

    canEditUnit(unitId = AppState.viewUnitId) {
      return Boolean(AppState.currentUser && unitId === AppState.currentUser.unitId);
    },

    requireOwnUnit(unitId = AppState.viewUnitId, message = 'Esta unidade está disponível somente para consulta. Alterações são permitidas apenas na sua unidade de vínculo.') {
      if (this.canEditUnit(unitId)) return true;
      UI.toast('warning', 'Consulta somente leitura', message);
      return false;
    },

    requireInvoiceUnit(invoice, message = 'Esta NF-e pertence a outra unidade e está disponível apenas para consulta.') {
      if (invoice && this.canEditUnit(invoice.unitId)) return true;
      UI.toast('warning', 'Unidade sem permissão de edição', message);
      return false;
    },

    applyUiAccess() {
      const allowedViews = new Set(this.getAllowedViews());
      Dom.navItems.forEach(button => {
        const visible = allowedViews.has(button.dataset.view);
        button.hidden = !visible;
        if (!visible) button.removeAttribute('aria-current');
      });

      document.querySelectorAll('[data-nav-group-label]').forEach(label => {
        const group = label.dataset.navGroupLabel;
        const hasVisibleItems = Dom.navItems.some(button => button.dataset.navGroup === group && !button.hidden);
        label.hidden = !hasVisibleItems;
      });

      const canUseGlobalSearch = this.getProfile().canUseGlobalSearch !== false;
      if (Dom.refs.globalSearchForm) Dom.refs.globalSearchForm.hidden = !canUseGlobalSearch;
      Dom.refs.appShell?.classList.toggle('app--compact-header', !canUseGlobalSearch);
      if (!canUseGlobalSearch && Dom.refs.globalSearch) Dom.refs.globalSearch.value = '';
    }
  });

  const Html = Object.freeze({
    escape(value) {
      return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    },

    attribute(value) {
      return Html.escape(value).replace(/`/g, '&#096;');
    },

    icon(name, className = '') {
      const cssClass = className ? ` class="${Html.attribute(className)}"` : '';
      return `<i data-lucide="${Html.attribute(name)}"${cssClass}></i>`;
    },

    iconCheck() { return Html.icon('circle-check-big'); },
    iconAlert() { return Html.icon('triangle-alert'); },
    iconClock() { return Html.icon('clock-3'); },
    iconBarcode() { return Html.icon('scan-barcode'); }
  });

  const Utils = Object.freeze({
    clampNumber(value, min, max, fallback) {
      const number = Number(value);
      if (!Number.isFinite(number)) return fallback;
      return Math.min(max, Math.max(min, Math.round(number)));
    },

    average(values) {
      return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    },

    debounce(callback, delay) {
      let timerId = null;
      return (...args) => {
        window.clearTimeout(timerId);
        timerId = window.setTimeout(() => callback(...args), delay);
      };
    },

    createId() {
      if (window.crypto?.randomUUID) return window.crypto.randomUUID();
      return `cef-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    },

    safeJsonParse(value) {
      if (!value) return null;
      try {
        return JSON.parse(value);
      } catch {
        return null;
      }
    }
  });

  const DATE_FORMATTERS = Object.freeze({
    dateTime: new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    }),
    shortDate: new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }),
    time: new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    fullDate: new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  });

  const DateUtils = Object.freeze({
    startOfDay(date) {
      const result = new Date(date);
      result.setHours(0, 0, 0, 0);
      return result;
    },

    toKey(date) {
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    },

    isToday(isoDate) {
      if (!isoDate) return false;
      return DateUtils.toKey(new Date(isoDate)) === DateUtils.toKey(new Date());
    },

    formatDateTime(isoDate) {
      if (!isoDate) return '—';
      const date = new Date(isoDate);
      if (Number.isNaN(date.getTime())) return '—';
      return DATE_FORMATTERS.dateTime.format(date);
    },

    formatShortDateTime(isoDate) {
      const date = new Date(isoDate);
      if (Number.isNaN(date.getTime())) return { date: '—', time: '—' };
      return {
        date: DATE_FORMATTERS.shortDate.format(date),
        time: DATE_FORMATTERS.time.format(date)
      };
    },

    formatDuration(ms) {
      if (ms === null || ms === undefined || Number.isNaN(ms) || ms < 0) return '—';
      const totalMinutes = Math.max(0, Math.round(ms / 60000));
      if (totalMinutes < 60) return `${totalMinutes} min`;
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
    }
  });

  const NfeService = Object.freeze({
    parse(rawValue) {
      const raw = String(rawValue ?? '').trim();
      const digits = raw.replace(/\D/g, '');
      const errors = [];

      if (!raw) errors.push('Nenhum conteúdo foi recebido do leitor.');
      if (digits.length !== 44) errors.push(`A chave deve possuir exatamente 44 dígitos; foram encontrados ${digits.length}.`);

      if (digits.length !== 44) {
        return { valid: false, raw, digits, rawLength: raw.length, errors };
      }

      const ufCode = digits.slice(0, 2);
      const issuePeriod = digits.slice(2, 6);
      const cnpj = digits.slice(6, 20);
      const model = digits.slice(20, 22);
      const series = digits.slice(22, 25);
      const number = digits.slice(25, 34);
      const emissionType = digits.slice(34, 35);
      const numericCode = digits.slice(35, 43);
      const checkDigit = digits.slice(43, 44);
      const calculatedDigit = String(NfeService.calculateDv(digits.slice(0, 43)));

      if (!UF_CODES[ufCode]) errors.push('Código de UF inválido na chave de acesso.');
      if (model !== '55') errors.push(`Modelo ${model} não corresponde a NF-e modelo 55.`);
      if (!NfeService.validateCnpj(cnpj)) errors.push('CNPJ do emitente não passou na validação matemática.');
      if (checkDigit !== calculatedDigit) errors.push(`Dígito verificador inválido: esperado ${calculatedDigit}, recebido ${checkDigit}.`);

      return {
        valid: errors.length === 0,
        raw,
        digits,
        key: digits,
        rawLength: raw.length,
        ufCode,
        uf: UF_CODES[ufCode] || '—',
        issuePeriod,
        cnpj,
        model,
        series,
        number,
        emissionType,
        numericCode,
        checkDigit,
        calculatedDigit,
        errors
      };
    },

    calculateDv(first43Digits) {
      const digits = String(first43Digits || '').replace(/\D/g, '');
      if (digits.length !== 43) return -1;

      let weight = 2;
      let sum = 0;

      for (let index = digits.length - 1; index >= 0; index -= 1) {
        sum += Number(digits[index]) * weight;
        weight = weight === 9 ? 2 : weight + 1;
      }

      const result = 11 - (sum % 11);
      return result === 10 || result === 11 ? 0 : result;
    },

    validateCnpj(value) {
      const cnpj = String(value || '').replace(/\D/g, '');
      if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;

      const calculateDigit = (base, weights) => {
        const sum = weights.reduce((accumulator, weight, index) => accumulator + Number(base[index]) * weight, 0);
        const remainder = sum % 11;
        return remainder < 2 ? 0 : 11 - remainder;
      };

      const firstDigit = calculateDigit(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
      if (Number(cnpj[12]) !== firstDigit) return false;

      const secondDigit = calculateDigit(cnpj.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
      return Number(cnpj[13]) === secondDigit;
    },

    buildAccessKey({ ufCode = '35', date = new Date(), cnpj, series = 1, number, emissionType = '1', numericCode = '12345678' }) {
      const issuePeriod = `${String(date.getFullYear()).slice(-2)}${String(date.getMonth() + 1).padStart(2, '0')}`;
      const first43 = [
        String(ufCode).padStart(2, '0'),
        issuePeriod,
        String(cnpj).replace(/\D/g, '').padStart(14, '0').slice(-14),
        '55',
        String(series).replace(/\D/g, '').padStart(3, '0').slice(-3),
        String(number).replace(/\D/g, '').padStart(9, '0').slice(-9),
        String(emissionType).replace(/\D/g, '').slice(0, 1) || '1',
        String(numericCode).replace(/\D/g, '').padStart(8, '0').slice(-8)
      ].join('');

      return `${first43}${NfeService.calculateDv(first43)}`;
    }
  });

  const Format = Object.freeze({
    invoiceNumber(number) {
      const normalized = String(number || '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
      return normalized || '0';
    },

    series(series) {
      const normalized = String(series || '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
      return normalized || '0';
    },

    cnpj(value) {
      const digits = String(value || '').replace(/\D/g, '');
      if (digits.length !== 14) return value || '';
      return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
    },

    cnpjInput(value) {
      const digits = String(value || '').replace(/\D/g, '').slice(0, 14);
      if (!digits) return '';

      let formatted = digits.slice(0, 2);
      if (digits.length > 2) formatted += `.${digits.slice(2, 5)}`;
      if (digits.length > 5) formatted += `.${digits.slice(5, 8)}`;
      if (digits.length > 8) formatted += `/${digits.slice(8, 12)}`;
      if (digits.length > 12) formatted += `-${digits.slice(12, 14)}`;
      return formatted;
    },

    csvCell(value) {
      return `"${String(value ?? '').replace(/"/g, '""')}"`;
    }
  });

  const DataFactory = Object.freeze({
    createDefaultData() {
      return {
        schemaVersion: CONFIG.schemaVersion,
        invoices: [],
        auditEvents: [],
        settings: {
          theme: 'light',
          slaMinutes: 30,
          slaByUnit: Object.fromEntries(Object.keys(UNITS).map(unitId => [unitId, 30])),
          suppliers: [],
          drivers: [],
          occurrenceTypes: DEFAULT_OCCURRENCE_TYPES.map(item => ({ ...item }))
        }
      };
    },

    normalizeSuppliers(items) {
      if (!Array.isArray(items)) return [];
      const seen = new Set();

      return items
        .map(item => {
          const cnpj = String(item?.cnpj || '').replace(/\D/g, '');
          const name = String(item?.name || '').trim();
          if (cnpj.length !== 14 || !name || seen.has(cnpj)) return null;
          seen.add(cnpj);
          return { cnpj, name };
        })
        .filter(Boolean);
    },

    normalizeDrivers(items) {
      if (!Array.isArray(items)) return [];
      const byDocument = new Map();
      items.forEach(item => {
        const name = String(item?.name || '').trim().toLocaleUpperCase('pt-BR');
        const document = String(item?.document || '').trim().toLocaleUpperCase('pt-BR');
        const vehicle = String(item?.vehicle || '').trim().toLocaleUpperCase('pt-BR');
        if (!name || !document) return;
        byDocument.set(document.replace(/[^A-Z0-9]/g, ''), { name, document, vehicle });
      });
      return [...byDocument.values()];
    },

    normalizeOccurrenceTypes(items) {
      const source = Array.isArray(items) && items.length ? items : DEFAULT_OCCURRENCE_TYPES;
      const seen = new Set();
      const normalized = source
        .map(item => {
          const id = String(item?.id || '').trim();
          const label = String(item?.label || '').trim();
          if (!id || !label || seen.has(id)) return null;
          seen.add(id);
          return { id, label };
        })
        .filter(Boolean);

      return normalized.length ? normalized : DEFAULT_OCCURRENCE_TYPES.map(item => ({ ...item }));
    },

    normalizeOccurrence(item) {
      if (!item || typeof item !== 'object') return null;
      return {
        id: String(item.id || Utils.createId()),
        type: String(item.type || 'other'),
        typeLabel: String(item.typeLabel || ''),
        description: String(item.description || ''),
        createdAt: item.createdAt || new Date().toISOString(),
        createdBy: String(item.createdBy || 'Sistema'),
        resolvedAt: item.resolvedAt || null,
        resolvedBy: item.resolvedBy || null,
        purchaseTreatment: String(item.purchaseTreatment || ''),
        purchaseDecision: String(item.purchaseDecision || ''),
        purchaseHandledAt: item.purchaseHandledAt || null,
        purchaseHandledBy: item.purchaseHandledBy || null
      };
    },

    normalizeInvoice(invoice) {
      if (!invoice || typeof invoice !== 'object') return null;
      const occurrences = Array.isArray(invoice.occurrences) ? invoice.occurrences.map(DataFactory.normalizeOccurrence).filter(Boolean) : [];
      const storedStatus = STATUS[invoice.status] ? invoice.status : 'entry_registered';
      const legacyRejectedReturn = storedStatus === 'returned'
        && !invoice.doubleCheckAt
        && !invoice.completedAt
        && occurrences.some(item => item.purchaseDecision === 'rejected');
      const status = legacyRejectedReturn ? 'return_awaiting_double_check' : storedStatus;

      return {
        id: String(invoice.id || Utils.createId()),
        accessKey: invoice.accessKey ? String(invoice.accessKey) : null,
        number: String(invoice.number || '').padStart(9, '0').slice(-9),
        series: String(invoice.series || '').padStart(3, '0').slice(-3),
        cnpj: String(invoice.cnpj || ''),
        supplierName: String(invoice.supplierName || ''),
        ufCode: String(invoice.ufCode || ''),
        uf: String(invoice.uf || ''),
        model: String(invoice.model || ''),
        issuePeriod: String(invoice.issuePeriod || ''),
        emissionType: String(invoice.emissionType || ''),
        driverName: String(invoice.driverName || '').trim().toLocaleUpperCase('pt-BR'),
        driverDocument: String(invoice.driverDocument || '').trim().toLocaleUpperCase('pt-BR'),
        vehicle: String(invoice.vehicle || '').trim().toLocaleUpperCase('pt-BR'),
        unitId: String(invoice.unitId || 'sjrp'),
        unitName: String(invoice.unitName || UNITS.sjrp.name),
        status,
        statusBeforeOccurrence: invoice.statusBeforeOccurrence || null,
        entryAt: invoice.entryAt || new Date().toISOString(),
        entryBy: String(invoice.entryBy || 'Sistema'),
        receivingStartedAt: invoice.receivingStartedAt || null,
        receivingStartedBy: invoice.receivingStartedBy || null,
        receivedAt: invoice.receivedAt || null,
        receivedBy: invoice.receivedBy || null,
        returnApprovedAt: invoice.returnApprovedAt || (legacyRejectedReturn ? invoice.returnedAt : null) || null,
        returnApprovedBy: invoice.returnApprovedBy || (legacyRejectedReturn ? invoice.returnedBy : null) || null,
        returnedAt: legacyRejectedReturn ? null : invoice.returnedAt || null,
        returnedBy: legacyRejectedReturn ? null : invoice.returnedBy || null,
        returnReason: String(invoice.returnReason || ''),
        returnOccurrenceType: String(invoice.returnOccurrenceType || ''),
        doubleCheckAt: invoice.doubleCheckAt || invoice.completedAt || null,
        doubleCheckBy: invoice.doubleCheckBy || null,
        completedAt: invoice.completedAt || null,
        occurrences,
        legacy: Boolean(invoice.legacy)
      };
    },

    normalizeStoredData(data, preferredTheme) {
      const normalized = DataFactory.createDefaultData();
      const settings = data?.settings && typeof data.settings === 'object' ? data.settings : {};

      normalized.invoices = Array.isArray(data?.invoices) ? data.invoices.map(DataFactory.normalizeInvoice).filter(Boolean) : [];
      normalized.auditEvents = Array.isArray(data?.auditEvents) ? data.auditEvents.filter(Boolean) : [];
      normalized.settings.theme = ['light', 'dark'].includes(settings.theme) ? settings.theme : preferredTheme;
      normalized.settings.slaMinutes = Utils.clampNumber(settings.slaMinutes, 5, 480, 30);
      normalized.settings.slaByUnit = Object.fromEntries(Object.keys(UNITS).map(unitId => [unitId, Utils.clampNumber(settings.slaByUnit?.[unitId], 5, 480, normalized.settings.slaMinutes)]));
      normalized.settings.suppliers = DataFactory.normalizeSuppliers(settings.suppliers);
      normalized.settings.drivers = DataFactory.normalizeDrivers(settings.drivers);
      normalized.settings.occurrenceTypes = DataFactory.normalizeOccurrenceTypes(settings.occurrenceTypes);
      return normalized;
    }
  });

  const StorageService = Object.freeze({
    get(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },

    set(key, value) {
      try {
        localStorage.setItem(key, value);
        return true;
      } catch (error) {
        console.error('Falha ao salvar os dados locais:', error);
        return false;
      }
    },

    load(preferredTheme) {
      const current = Utils.safeJsonParse(StorageService.get(CONFIG.storageKey));
      if (current?.schemaVersion === CONFIG.schemaVersion) {
        return DataFactory.normalizeStoredData(current, preferredTheme);
      }

      const previous = Utils.safeJsonParse(StorageService.get(CONFIG.previousStorageKey));
      if (previous?.schemaVersion === 2) {
        return StorageService.migrateV2(previous, preferredTheme);
      }

      const legacy = Utils.safeJsonParse(StorageService.get(CONFIG.legacyStorageKey));
      const data = DataFactory.createDefaultData();
      data.settings.theme = preferredTheme;
      if (Array.isArray(legacy) && legacy.length) StorageService.migrateLegacyRecords(legacy, data);
      return data;
    },

    save(data) {
      data.schemaVersion = CONFIG.schemaVersion;
      return StorageService.set(CONFIG.storageKey, JSON.stringify(data));
    },

    migrateV2(previous, preferredTheme) {
      const migrated = DataFactory.createDefaultData();
      const realInvoices = Array.isArray(previous.invoices) ? previous.invoices.filter(item => item && !item.demo) : [];
      migrated.invoices = realInvoices.map(DataFactory.normalizeInvoice).filter(Boolean);

      const validIds = new Set(migrated.invoices.map(item => item.id));
      migrated.auditEvents = Array.isArray(previous.auditEvents)
        ? previous.auditEvents.filter(event => event && !event.demo && validIds.has(String(event.invoiceId)))
        : [];

      migrated.settings.theme = ['light', 'dark'].includes(previous.settings?.theme) ? previous.settings.theme : preferredTheme;
      migrated.settings.slaMinutes = Utils.clampNumber(previous.settings?.slaMinutes, 5, 480, 30);
      migrated.settings.slaByUnit = Object.fromEntries(Object.keys(UNITS).map(unitId => [unitId, migrated.settings.slaMinutes]));

      const suppliers = new Map();
      migrated.invoices.forEach(invoice => {
        if (invoice.cnpj && invoice.supplierName) suppliers.set(invoice.cnpj, invoice.supplierName);
      });
      migrated.settings.suppliers = [...suppliers].map(([cnpj, name]) => ({ cnpj, name }));
      return migrated;
    },

    migrateLegacyRecords(legacyItems, data) {
      legacyItems.forEach(item => {
        if (!item?.number) return;
        const isCompleted = item.status === 'completed';
        const invoice = DataFactory.normalizeInvoice({
          id: String(item.id || Utils.createId()),
          accessKey: null,
          number: String(item.number),
          series: '0',
          cnpj: '',
          supplierName: '',
          unitId: 'sjrp',
          unitName: String(item.unit || UNITS.sjrp.name),
          status: isCompleted ? 'completed' : 'divergence',
          statusBeforeOccurrence: isCompleted ? null : 'entry_registered',
          entryAt: item.entryAt,
          entryBy: 'Migração V1',
          completedAt: isCompleted ? item.completedAt : null,
          doubleCheckAt: isCompleted ? item.completedAt : null,
          doubleCheckBy: isCompleted ? 'Migração V1' : null,
          legacy: true,
          occurrences: isCompleted ? [] : [{
            id: Utils.createId(),
            type: 'document',
            typeLabel: 'Documentação pendente',
            description: 'Registro migrado da V1 sem chave NF-e completa. Requer revisão manual.',
            createdAt: new Date().toISOString(),
            createdBy: 'Migração V1',
            resolvedAt: null,
            resolvedBy: null
          }]
        });

        data.invoices.push(invoice);
        data.auditEvents.push({
          id: Utils.createId(),
          invoiceId: invoice.id,
          action: 'migration',
          label: 'Registro migrado da V1',
          at: invoice.entryAt,
          user: 'Migração V1',
          unitId: invoice.unitId,
          unitName: invoice.unitName,
          previousStatus: null,
          newStatus: invoice.status,
          note: 'Registro legado preservado sem chave de acesso completa.'
        });
      });
    }
  });

  const AuthSessionStore = Object.freeze({
    read() {
      try {
        const stored = Utils.safeJsonParse(localStorage.getItem(CONFIG.authSessionKey));
        if (!stored || typeof stored !== 'object') return null;
        const username = String(stored.username || '');
        const lastActivityAt = Number(stored.lastActivityAt || 0);
        if (!username || !Number.isFinite(lastActivityAt) || lastActivityAt <= 0) return null;
        return { username, lastActivityAt };
      } catch {
        return null;
      }
    },

    write(username, lastActivityAt) {
      try {
        localStorage.setItem(CONFIG.authSessionKey, JSON.stringify({
          username: String(username || ''),
          lastActivityAt: Number(lastActivityAt || Date.now())
        }));
        return true;
      } catch (error) {
        console.warn('Não foi possível persistir a sessão local.', error);
        return false;
      }
    },

    clear() {
      try {
        localStorage.removeItem(CONFIG.authSessionKey);
      } catch {
        return false;
      }
      return true;
    }
  });

  const IconService = Object.freeze({
    refresh() {
      if (!window.lucide?.createIcons) return;
      try {
        window.lucide.createIcons({
          attrs: {
            'aria-hidden': 'true',
            'stroke-width': 1.8
          }
        });
      } catch (error) {
        console.warn('A biblioteca de ícones não pôde ser atualizada.', error);
      }
    }
  });

  const SessionHeartbeat = {
    timerId: null,
    lastPersistedAt: 0,

    start({ lastActivityAt = Date.now() } = {}) {
      this.stop({ clearStoredSession: false, resetActivity: false });
      const now = Date.now();
      const normalizedActivity = Number.isFinite(Number(lastActivityAt)) ? Number(lastActivityAt) : now;
      AppState.lastActivityAt = Math.min(now, normalizedActivity);
      this.persist(true);
      this.timerId = window.setInterval(() => this.beat(), CONFIG.heartbeatIntervalMs);
    },

    stop({ clearStoredSession = false, resetActivity = true } = {}) {
      if (this.timerId) window.clearInterval(this.timerId);
      this.timerId = null;
      this.lastPersistedAt = 0;
      if (resetActivity) AppState.lastActivityAt = 0;
      if (clearStoredSession) AuthSessionStore.clear();
    },

    persist(force = false) {
      if (!AppState.currentUser || !AppState.lastActivityAt) return;
      const now = Date.now();
      if (!force && now - this.lastPersistedAt < CONFIG.activityPersistThrottleMs) return;
      AuthSessionStore.write(AppState.currentUser.username, AppState.lastActivityAt);
      this.lastPersistedAt = now;
    },

    noteActivity() {
      if (!AppState.currentUser) return;
      AppState.lastActivityAt = Date.now();
      this.persist(false);
    },

    beat() {
      if (!AppState.currentUser) return;
      const now = Date.now();
      const idleFor = now - AppState.lastActivityAt;
      if (idleFor >= CONFIG.idleTimeoutMs) {
        AuthController.expireSession('Sessão encerrada após 30 minutos sem atividade.');
        return;
      }
      this.persist(true);
    }
  };

  const Dom = {
    refs: {},
    views: [],
    navItems: [],
    openViewButtons: [],
    kpiCards: [],
    warehouseFilterButtons: [],
    purchasesFilterButtons: [],
    analyticsPeriodButtons: [],

    cache() {
      const ids = [
        'loginScreen', 'loginForm', 'loginUnit', 'loginProfile', 'loginUser', 'loginPassword', 'loginError', 'loginContext', 'togglePassword', 'appShell',
        'processTransition', 'processTransitionMark', 'processTransitionStatus',
        'sidebar', 'sidebarBackdrop', 'mobileMenuButton', 'viewEyebrow', 'viewTitle', 'headerUnit', 'headerUser',
        'headerRole', 'menuUserName', 'menuUserUnit', 'userAvatar', 'liveClock', 'themeToggle', 'fullscreenToggle',
        'userMenuButton', 'userMenu', 'logoutButton', 'globalSearchForm', 'globalSearch', 'unitScope', 'unitScopeSelect', 'unitScopeStatus', 'navGateCount',
        'navWarehouseCount', 'navPurchasesCount', 'kpiEntriesToday', 'kpiEntriesCaption', 'kpiAwaitingReceiving', 'kpiAwaitingDouble',
        'kpiCompletedToday', 'kpiAvgReceiving', 'kpiAvgCycle', 'dashboardEntriesChart', 'dashboardStatusDonut',
        'dashboardStatusCenter', 'dashboardStatusLegend', 'attentionList', 'gateUnit', 'scanInput', 'processScan', 'clearScan', 'scanFeedback', 'transportData', 'driverName', 'driverDocument', 'vehicle', 'driverHelp', 'clearDriver',
        'lastAction', 'gateTodayCount', 'gateQueueCount', 'gateDoubleCount', 'gateCompletedCount', 'warehouseSla',
        'warehouseSearch', 'clearWarehouseFilters', 'warehouseOpenCount', 'warehouseAwaitingCount', 'warehouseReturnedCount', 'warehouseAllCount',
        'warehouseTableBody', 'warehouseEmpty', 'purchasesHeaderCount', 'purchasesPendingCount', 'purchasesResolvedCount', 'purchasesRejectedCount', 'purchasesSearch', 'clearPurchasesFilters', 'purchasesTableBody', 'purchasesEmpty', 'traceSearch', 'traceStatus', 'traceDateFrom', 'traceDateTo',
        'traceSort', 'clearTraceFilters', 'traceResultSummary', 'traceFilterHint', 'traceTableBody', 'traceEmpty',
        'tracePrev', 'traceNext', 'tracePageInfo', 'exportCsv', 'exportManagerialReport', 'analyticsVolume', 'analyticsCompletionRate',
        'analyticsSlaRate', 'analyticsOpenBacklog', 'analyticsAvgReceiving', 'analyticsAvgCycle', 'analyticsEntriesChart', 'analyticsStatusDonut',
        'analyticsStatusCenter', 'analyticsStatusLegend', 'hourlyChart', 'cycleChart', 'slaMinutes', 'saveSla', 'supplierForm', 'supplierCnpj', 'supplierName', 'saveSupplier', 'supplierSearch', 'supplierList', 'supplierFile', 'supplierImportFeedback', 'downloadSupplierTemplate', 'occurrenceTypeForm', 'newOccurrenceType',
        'addOccurrenceType', 'occurrenceTypeSearch', 'occurrenceTypeList', 'driverSettingsForm', 'driverSettingsDocument', 'driverSettingsName', 'driverSettingsVehicle', 'saveDriver', 'driverSettingsSearch', 'driverSettingsList', 'toastContainer',
        'drilldownModal', 'drilldownTitle', 'drilldownSubtitle', 'drilldownBody', 'detailBackdrop', 'detailDrawer',
        'closeDetail', 'detailTitle', 'detailSubtitle', 'detailBody', 'detailFooter', 'confirmModal', 'confirmTitle',
        'confirmMessage', 'confirmCancel', 'confirmAccept', 'mainContent'
      ];

      this.refs = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
      this.views = [...document.querySelectorAll('.view')];
      this.navItems = [...document.querySelectorAll('[data-view]')];
      this.openViewButtons = [...document.querySelectorAll('[data-open-view]')];
      this.kpiCards = [...document.querySelectorAll('[data-drilldown]')];
      this.warehouseFilterButtons = [...document.querySelectorAll('[data-warehouse-filter]')];
      this.purchasesFilterButtons = [...document.querySelectorAll('[data-purchases-filter]')];
      this.analyticsPeriodButtons = [...document.querySelectorAll('[data-period]')];
    },

    setText(element, value) {
      if (element) element.textContent = String(value ?? '');
    },

    setHtml(element, html) {
      if (!element) return;
      const needsIconRefresh = html.includes('data-lucide=');
      element.innerHTML = html;
      if (needsIconRefresh) IconService.refresh();
    },

    setVisible(element, visible) {
      if (element) element.hidden = !visible;
    },

    setPressed(buttons, activeButton) {
      buttons.forEach(button => {
        const active = button === activeButton;
        button.classList.toggle('segmented__button--active', active);
        button.setAttribute('aria-pressed', String(active));
      });
    }
  };

  const Domain = Object.freeze({
    getCurrentUnit() {
      return UNITS[AppState.currentUser?.unitId] || UNITS.sjrp;
    },

    getViewedUnit() {
      return UNITS[AppState.viewUnitId] || Domain.getCurrentUnit();
    },

    isViewingHomeUnit() {
      return Boolean(AppState.currentUser && AppState.viewUnitId === AppState.currentUser.unitId);
    },

    canEditInvoice(invoice) {
      return Boolean(invoice && AppState.currentUser && invoice.unitId === AppState.currentUser.unitId);
    },

    getSlaMinutes(unitId = AppState.viewUnitId) {
      const fallback = AppState.data?.settings?.slaMinutes ?? 30;
      return Utils.clampNumber(AppState.data?.settings?.slaByUnit?.[unitId], 5, 480, fallback);
    },

    getUnitInvoices() {
      if (!AppState.currentUser) return [];
      const unitId = AppState.viewUnitId || AppState.currentUser.unitId;
      return AppState.data.invoices.filter(invoice => invoice.unitId === unitId);
    },

    findInvoice(id) {
      return AppState.data.invoices.find(invoice => invoice.id === id) || null;
    },

    getConfiguredSupplierName(cnpj) {
      return AppState.data.settings.suppliers.find(item => item.cnpj === cnpj)?.name || '';
    },

    getSupplierDisplay(invoice) {
      return Domain.getConfiguredSupplierName(invoice.cnpj) || invoice.supplierName || 'Fornecedor não cadastrado';
    },

    getOccurrenceTypeLabel(id) {
      return AppState.data.settings.occurrenceTypes.find(item => item.id === id)?.label
        || DEFAULT_OCCURRENCE_TYPES.find(item => item.id === id)?.label
        || 'Ocorrência';
    },

    addAuditEvent(invoice, action, label, previousStatus, newStatus, note = '', at = new Date().toISOString()) {
      const auditEvent = {
        id: Utils.createId(),
        invoiceId: invoice.id,
        action,
        label,
        at,
        user: AppState.currentUser?.username || invoice.entryBy || 'Sistema',
        unitId: invoice.unitId,
        unitName: invoice.unitName,
        previousStatus,
        newStatus,
        note
      };

      AppState.data.auditEvents.push(auditEvent);
      return auditEvent;
    },

    getAuditEvents(invoiceId) {
      return AppState.data.auditEvents
        .filter(event => event.invoiceId === invoiceId)
        .sort((first, second) => new Date(first.at) - new Date(second.at));
    },

    calculateMetrics(invoices) {
      const firstChecks = invoices.filter(item => item.entryAt);
      const entriesToday = firstChecks.filter(item => DateUtils.isToday(item.entryAt));
      const awaitingWarehouse = invoices.filter(item => item.status === 'entry_registered');
      const receivingNow = invoices.filter(item => item.status === 'receiving');
      const awaitingReceiving = invoices.filter(item => ['entry_registered', 'receiving'].includes(item.status));
      const awaitingRegularDouble = invoices.filter(item => item.status === 'awaiting_double_check');
      const awaitingReturnDouble = invoices.filter(item => item.status === 'return_awaiting_double_check');
      const awaitingDouble = invoices.filter(item => ['awaiting_double_check', 'return_awaiting_double_check'].includes(item.status));
      const completedToday = invoices.filter(item => item.status === 'completed' && DateUtils.isToday(item.completedAt));
      const returnedToday = invoices.filter(item => item.status === 'returned' && DateUtils.isToday(item.doubleCheckAt || item.returnedAt));
      const finalizedChecks = invoices.filter(item => ['completed', 'returned'].includes(item.status) && (item.doubleCheckAt || item.completedAt || item.returnedAt));
      const finalizedToday = finalizedChecks.filter(item => DateUtils.isToday(item.doubleCheckAt || item.completedAt || item.returnedAt));
      const receivingDurations = invoices
        .filter(item => item.receivedAt)
        .map(item => new Date(item.receivedAt) - new Date(item.entryAt))
        .filter(value => value >= 0);
      const cycleDurations = invoices
        .filter(item => item.completedAt)
        .map(item => new Date(item.completedAt) - new Date(item.entryAt))
        .filter(value => value >= 0);
      const slaMinutes = Domain.getSlaMinutes(AppState.viewUnitId);
      const receivedInvoices = invoices.filter(item => item.receivedAt);
      const withinSla = receivedInvoices.filter(item => (new Date(item.receivedAt) - new Date(item.entryAt)) <= slaMinutes * 60000);
      const openBacklog = invoices.filter(item => !['completed', 'returned'].includes(item.status));

      return {
        firstChecks,
        entriesToday,
        awaitingWarehouse,
        receivingNow,
        awaitingReceiving,
        awaitingRegularDouble,
        awaitingReturnDouble,
        awaitingDouble,
        completedToday,
        returnedToday,
        finalizedChecks,
        finalizedToday,
        avgReceivingMs: Utils.average(receivingDurations),
        avgCycleMs: Utils.average(cycleDurations),
        slaRate: receivedInvoices.length ? (withinSla.length / receivedInvoices.length) * 100 : null,
        openBacklog
      };
    },

    getInvoicesInLastDays(invoices, days) {
      const threshold = DateUtils.startOfDay(new Date());
      threshold.setDate(threshold.getDate() - (days - 1));
      return invoices.filter(invoice => new Date(invoice.entryAt) >= threshold);
    },

    getInvoiceSearchText(invoice) {
      return [
        invoice.number,
        Format.invoiceNumber(invoice.number),
        invoice.series,
        invoice.accessKey,
        invoice.cnpj,
        Format.cnpj(invoice.cnpj),
        Domain.getSupplierDisplay(invoice),
        invoice.driverName,
        invoice.driverDocument,
        invoice.vehicle,
        invoice.unitName
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('pt-BR');
    },

    isReceivingOverdue(invoice, slaMinutes) {
      if (!['entry_registered', 'receiving'].includes(invoice.status)) return false;
      return Date.now() - new Date(invoice.entryAt).getTime() > slaMinutes * 60000;
    },

    formatReceivingDuration(invoice) {
      if (!invoice.receivedAt) {
        if (invoice.status === 'returned' && invoice.returnedAt) {
          return `Devolvida após ${DateUtils.formatDuration(new Date(invoice.returnedAt) - new Date(invoice.entryAt))}`;
        }
        if (['entry_registered', 'receiving'].includes(invoice.status)) {
          return `Aguardando há ${DateUtils.formatDuration(Date.now() - new Date(invoice.entryAt))}`;
        }
        return '—';
      }
      return DateUtils.formatDuration(new Date(invoice.receivedAt) - new Date(invoice.entryAt));
    },

    formatInvoiceCycle(invoice) {
      if (!invoice.entryAt) return '—';
      if (!invoice.completedAt && invoice.status === 'completed') return '—';
      const endAt = invoice.completedAt || invoice.returnedAt || null;
      const end = endAt ? new Date(endAt) : new Date();
      const duration = end - new Date(invoice.entryAt);
      if (invoice.completedAt) return DateUtils.formatDuration(duration);
      if (invoice.returnedAt) return `Devolução · ${DateUtils.formatDuration(duration)}`;
      return `Em aberto · ${DateUtils.formatDuration(duration)}`;
    },

    getActiveOccurrence(invoice) {
      return [...(invoice?.occurrences || [])].reverse().find(item => !item.resolvedAt) || null;
    },

    getLatestPurchasingOccurrence(invoice) {
      return [...(invoice?.occurrences || [])].reverse().find(item => !item.resolvedAt || item.purchaseHandledAt) || null;
    },

    getPurchasingInvoices() {
      return Domain.getUnitInvoices().filter(invoice => (invoice.occurrences || []).some(item => !item.resolvedAt || item.purchaseHandledAt));
    },

    getFilteredTraceInvoices() {
      const filters = AppState.trace;
      const items = Domain.getUnitInvoices().filter(invoice => {
        if (filters.status !== 'all' && invoice.status !== filters.status) return false;
        if (filters.search && !Domain.getInvoiceSearchText(invoice).includes(filters.search)) return false;

        const entryDate = DateUtils.toKey(new Date(invoice.entryAt));
        if (filters.dateFrom && entryDate < filters.dateFrom) return false;
        if (filters.dateTo && entryDate > filters.dateTo) return false;
        return true;
      });

      const statusSort = (first, second) => (STATUS[first.status]?.order ?? 99) - (STATUS[second.status]?.order ?? 99);
      if (filters.sort === 'oldest') return items.sort((first, second) => new Date(first.entryAt) - new Date(second.entryAt));
      if (filters.sort === 'nf-asc') return items.sort((first, second) => first.number.localeCompare(second.number));
      if (filters.sort === 'status') return items.sort(statusSort);
      return items.sort((first, second) => new Date(second.entryAt) - new Date(first.entryAt));
    }
  });

  const UnitScopeController = Object.freeze({
    populate() {
      const select = Dom.refs.unitScopeSelect;
      if (!select || !AppState.currentUser) return;
      select.replaceChildren();
      Object.values(UNITS).forEach(unit => {
        select.add(new Option(unit.name, unit.id));
      });
      select.value = AppState.viewUnitId || AppState.currentUser.unitId;
      this.renderState();
    },

    setUnit(unitId, { notify = true } = {}) {
      if (!UNITS[unitId] || !AppState.currentUser) return;
      AppState.viewUnitId = unitId;
      AppState.trace.page = 1;
      this.renderState();
      Renderer.renderAll();
      Navigation.switchView(AppState.activeView, { scroll: false });
      if (AppState.activeView === 'gate' && Domain.isViewingHomeUnit()) UI.keepScannerReady();
      if (notify) {
        const unit = UNITS[unitId];
        const ownUnit = unitId === AppState.currentUser.unitId;
        UI.toast(
          ownUnit ? 'success' : 'warning',
          ownUnit ? 'Unidade de operação' : 'Modo consulta',
          ownUnit
            ? `${unit.name}: edição liberada conforme seu perfil.`
            : `${unit.name}: dados disponíveis para consulta. Alterações permanecem bloqueadas fora da sua unidade.`
        );
      }
    },

    renderState() {
      if (!AppState.currentUser) return;
      const viewed = Domain.getViewedUnit();
      const ownUnit = Domain.isViewingHomeUnit();
      if (Dom.refs.unitScopeSelect) Dom.refs.unitScopeSelect.value = viewed.id;
      Dom.setText(Dom.refs.unitScopeStatus, ownUnit ? 'Minha unidade' : 'Somente consulta');
      Dom.refs.unitScope?.classList.toggle('unit-scope--readonly', !ownUnit);
      Dom.refs.appShell?.classList.toggle('app--readonly-unit', !ownUnit);
    }
  });

  const DriverDirectory = Object.freeze({
    normalizeDocument(value) {
      return String(value || '').trim().toLocaleUpperCase('pt-BR').replace(/\s+/g, ' ');
    },

    documentKey(value) {
      return this.normalizeDocument(value).replace(/[^A-Z0-9]/g, '');
    },

    normalizeName(value) {
      return String(value || '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR');
    },

    normalizeVehicle(value) {
      return String(value || '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR');
    },

    findByDocument(value) {
      const key = this.documentKey(value);
      if (!key) return null;
      return AppState.data.settings.drivers.find(item => this.documentKey(item.document) === key) || null;
    },

    syncFromDocument() {
      if (!AppState.data || !Dom.refs.driverName || !Dom.refs.driverDocument) return;
      const typedKey = this.documentKey(Dom.refs.driverDocument.value);
      const match = this.findByDocument(Dom.refs.driverDocument.value);
      const previousAutoKey = String(Dom.refs.driverName.dataset.autofilledFor || '');

      if (match) {
        Dom.refs.driverName.value = match.name;
        Dom.refs.driverName.readOnly = true;
        Dom.refs.driverName.dataset.autofilledFor = this.documentKey(match.document);
        if (!Dom.refs.vehicle.value && match.vehicle) {
          Dom.refs.vehicle.value = match.vehicle;
          Dom.refs.vehicle.dataset.autofilledFor = this.documentKey(match.document);
        }
        Dom.setText(Dom.refs.driverHelp, `Documento reconhecido: ${match.name}. O nome foi preenchido automaticamente.`);
        return;
      }

      if (previousAutoKey) {
        Dom.refs.driverName.value = '';
        Dom.refs.driverName.readOnly = false;
        delete Dom.refs.driverName.dataset.autofilledFor;
      }
      const previousVehicleKey = String(Dom.refs.vehicle?.dataset?.autofilledFor || '');
      if (Dom.refs.vehicle && previousVehicleKey) {
        Dom.refs.vehicle.value = '';
        delete Dom.refs.vehicle.dataset.autofilledFor;
      }
      Dom.setText(
        Dom.refs.driverHelp,
        typedKey.length >= 5
          ? 'Documento ainda não cadastrado. Informe o nome do motorista para criar a correlação nesta entrada.'
          : 'Digite primeiro o CPF ou RG. Se o documento já estiver cadastrado, o nome do motorista será preenchido automaticamente.'
      );
    },

    getCurrentInput() {
      return {
        name: this.normalizeName(Dom.refs.driverName?.value),
        document: this.normalizeDocument(Dom.refs.driverDocument?.value),
        vehicle: this.normalizeVehicle(Dom.refs.vehicle?.value)
      };
    },

    validateCurrent() {
      const data = this.getCurrentInput();
      if (!data.document || this.documentKey(data.document).length < 5) {
        UI.toast('warning', 'Documento obrigatório', 'Informe primeiro o CPF ou RG do motorista.');
        Dom.refs.driverDocument?.focus();
        return null;
      }
      if (!data.name) {
        UI.toast('warning', 'Motorista obrigatório', 'Documento não localizado no cadastro. Informe o nome do motorista para registrar esta nova correlação.');
        Dom.refs.driverName?.focus();
        return null;
      }
      if (!data.vehicle) {
        UI.toast('warning', 'Veículo obrigatório', 'Informe o veículo ou a placa vinculada à entrada.');
        Dom.refs.vehicle?.focus();
        return null;
      }
      return data;
    },

    saveCurrent() {
      const { name, document, vehicle } = this.getCurrentInput();
      if (!name || !document) return null;
      const documentKey = this.documentKey(document);
      if (documentKey.length < 5) return null;

      let driver = AppState.data.settings.drivers.find(item => this.documentKey(item.document) === documentKey);
      if (!driver) {
        driver = { name, document, vehicle };
        AppState.data.settings.drivers.push(driver);
      } else {
        driver.name = name;
        if (vehicle) driver.vehicle = vehicle;
      }
      return { ...driver };
    },

    clear() {
      if (Dom.refs.driverDocument) Dom.refs.driverDocument.value = '';
      if (Dom.refs.driverName) {
        Dom.refs.driverName.value = '';
        Dom.refs.driverName.readOnly = false;
        delete Dom.refs.driverName.dataset.autofilledFor;
      }
      if (Dom.refs.vehicle) {
        Dom.refs.vehicle.value = '';
        delete Dom.refs.vehicle.dataset.autofilledFor;
      }
      Dom.setText(Dom.refs.driverHelp, 'Digite primeiro o CPF ou RG. Se o documento já estiver cadastrado, o nome do motorista será preenchido automaticamente.');
      Dom.refs.driverDocument?.focus();
    }
  });

  const Persistence = Object.freeze({
    save({ notifyOnError = true } = {}) {
      const saved = StorageService.save(AppState.data);
      if (!saved && notifyOnError) {
        UI.toast('error', 'Falha ao salvar', 'O navegador não permitiu gravar as alterações.');
      }
      return saved;
    }
  });

  const Templates = Object.freeze({
    statusPill(status, legacy = false) {
      if (legacy && !STATUS[status]) return '<span class="status-pill status-pill--legacy">Legado</span>';
      const meta = STATUS[status] || STATUS.entry_registered;
      return `<span class="status-pill status-pill--${Html.attribute(status)}">${Html.escape(meta.label)}</span>`;
    },

    invoiceIdentity(invoice) {
      const legacy = invoice.legacy ? ' · legado' : '';
      return `<div class="invoice-cell"><strong>NF ${Html.escape(Format.invoiceNumber(invoice.number))}</strong><small>Série ${Html.escape(Format.series(invoice.series))}${legacy}</small></div>`;
    },

    supplier(invoice) {
      const cnpj = invoice.cnpj ? Format.cnpj(invoice.cnpj) : 'CNPJ indisponível';
      return `<div class="supplier-cell"><strong>${Html.escape(Domain.getSupplierDisplay(invoice))}</strong><small>${Html.escape(cnpj)}</small></div>`;
    },

    time(iso, user) {
      const { date, time } = DateUtils.formatShortDateTime(iso);
      return `<div class="time-cell"><strong>${Html.escape(date)} · ${Html.escape(time)}</strong><small>${Html.escape(user || 'Sistema')}</small></div>`;
    },

    emptyState(title, message) {
      return `<div class="empty-state"><span class="empty-state__icon">${Html.iconCheck()}</span><strong>${Html.escape(title)}</strong><span>${Html.escape(message)}</span></div>`;
    },

    warehouseRow(invoice) {
      const elapsed = Date.now() - new Date(invoice.entryAt).getTime();
      const overdue = Domain.isReceivingOverdue(invoice, Domain.getSlaMinutes(invoice.unitId));
      const actions = [];
      const editable = Domain.canEditInvoice(invoice) && AccessControl.can('warehouse_operate');

      if (editable && invoice.status === 'entry_registered') {
        actions.push(`<button class="button button--secondary button--small" data-action="start-receiving" data-invoice-id="${Html.attribute(invoice.id)}" type="button">Iniciar</button>`);
      }
      if (editable && invoice.status === 'receiving') {
        actions.push(`<button class="button button--primary button--small" data-action="confirm-receiving" data-invoice-id="${Html.attribute(invoice.id)}" type="button">Confirmar</button>`);
      }
      actions.push(`<button class="button button--ghost button--small" data-action="open-invoice" data-invoice-id="${Html.attribute(invoice.id)}" type="button">Detalhes</button>`);

      const timeLabel = invoice.status === 'returned' && invoice.returnedAt
        ? `Devolvida · ${DateUtils.formatDuration(new Date(invoice.returnedAt) - new Date(invoice.entryAt))}`
        : `${overdue ? 'Atrasada · ' : ''}${DateUtils.formatDuration(elapsed)}`;

      return `<tr>
        <td>${Templates.invoiceIdentity(invoice)}</td>
        <td>${Templates.supplier(invoice)}</td>
        <td>${Templates.time(invoice.entryAt, invoice.entryBy)}</td>
        <td><span class="sla-badge ${overdue ? 'sla-badge--overdue' : ''}">${Html.escape(timeLabel)}</span></td>
        <td>${Templates.statusPill(invoice.status, invoice.legacy)}${(() => { const lastOccurrence = Domain.getLatestPurchasingOccurrence(invoice); return lastOccurrence?.purchaseDecision === 'resolved' ? '<span class="purchase-resolution-note">Ocorrência resolvida por Compras</span>' : ''; })()}</td>
        <td class="data-table__cell--right"><div class="row-actions">${actions.join('')}</div></td>
      </tr>`;
    },

    purchasesRow(invoice) {
      const occurrence = Domain.getLatestPurchasingOccurrence(invoice);
      if (!occurrence) return '';
      const pending = !occurrence.resolvedAt;
      const stateLabel = pending
        ? 'Aguardando Compras'
        : occurrence.purchaseDecision === 'rejected'
          ? invoice.status === 'return_awaiting_double_check'
            ? 'Rejeitada · aguardando segundo check'
            : 'Devolução concluída'
          : 'Tratativa concluída';
      const stateClass = pending ? 'pending' : occurrence.purchaseDecision === 'rejected' ? 'rejected' : 'resolved';
      const editable = pending && Domain.canEditInvoice(invoice) && AccessControl.can('purchase_treat');
      const actionLabel = editable ? 'Tratar ocorrência' : 'Ver tratativa';
      return `<tr>
        <td>${Templates.invoiceIdentity(invoice)}</td>
        <td>${Templates.supplier(invoice)}</td>
        <td><div class="purchase-occurrence-cell"><strong>${Html.escape(occurrence.typeLabel || Domain.getOccurrenceTypeLabel(occurrence.type))}</strong><small>${Html.escape(occurrence.description)}</small></div></td>
        <td>${Templates.time(occurrence.createdAt, occurrence.createdBy)}</td>
        <td><span class="purchase-state purchase-state--${stateClass}">${Html.escape(stateLabel)}</span></td>
        <td class="data-table__cell--right"><button class="button ${editable ? 'button--primary' : 'button--ghost'} button--small" type="button" data-action="open-invoice" data-invoice-id="${Html.attribute(invoice.id)}">${Html.escape(actionLabel)}</button></td>
      </tr>`;
    },

    traceRow(invoice) {
      return `<tr>
        <td>${Templates.statusPill(invoice.status, invoice.legacy)}</td>
        <td>${Templates.invoiceIdentity(invoice)}</td>
        <td>${Templates.supplier(invoice)}</td>
        <td>${Templates.time(invoice.entryAt, invoice.entryBy)}</td>
        <td>${invoice.receivedAt ? Templates.time(invoice.receivedAt, invoice.receivedBy) : '<span class="muted-cell">—</span>'}</td>
        <td>${invoice.doubleCheckAt ? Templates.time(invoice.doubleCheckAt, invoice.doubleCheckBy) : '<span class="muted-cell">—</span>'}</td>
        <td><strong>${Html.escape(Domain.formatInvoiceCycle(invoice))}</strong></td>
        <td class="data-table__cell--right"><button class="button button--ghost button--small" type="button" data-action="open-invoice" data-invoice-id="${Html.attribute(invoice.id)}">Abrir</button></td>
      </tr>`;
    },

    detailBody(invoice) {
      const audit = Domain.getAuditEvents(invoice.id);
      const occurrences = invoice.occurrences || [];
      const activeOccurrence = occurrences.some(item => !item.resolvedAt);
      const occurrenceOptions = AppState.data.settings.occurrenceTypes
        .map(item => `<option value="${Html.attribute(item.id)}">${Html.escape(item.label)}</option>`)
        .join('');

      const legacyNotice = invoice.legacy
        ? '<div class="legacy-note">Registro migrado da V1. A versão anterior não armazenava a chave NF-e completa, portanto este item possui rastreabilidade limitada.</div>'
        : '';

      const auditHtml = audit.length
        ? `<div class="timeline">${audit.map(event => `<div class="timeline__item"><span class="timeline__dot" aria-hidden="true"></span><div class="timeline__content"><strong>${Html.escape(event.label)}</strong><span>${Html.escape(DateUtils.formatDateTime(event.at))} · ${Html.escape(event.user || 'Sistema')}</span>${event.note ? `<span>${Html.escape(event.note)}</span>` : ''}</div></div>`).join('')}</div>`
        : Templates.emptyState('Sem eventos de auditoria', 'Nenhum evento foi encontrado para este registro.');

      const occurrenceHtml = occurrences.length
        ? occurrences.map(item => `<article class="occurrence-card"><strong>${Html.escape(item.typeLabel || Domain.getOccurrenceTypeLabel(item.type))}</strong><p>${Html.escape(item.description)}</p>${item.purchaseTreatment ? `<div class="occurrence-card__treatment"><span>Tratativa de Compras</span><strong>${Html.escape(item.purchaseTreatment)}</strong><small>${Html.escape(item.purchaseHandledBy || 'Compras')} · ${Html.escape(DateUtils.formatDateTime(item.purchaseHandledAt))}</small></div>` : ''}<small>${Html.escape(DateUtils.formatDateTime(item.createdAt))} · ${Html.escape(item.createdBy)}${item.resolvedAt ? ` · Resolvida em ${Html.escape(DateUtils.formatDateTime(item.resolvedAt))}` : ' · Aguardando Compras'}</small></article>`).join('')
        : '<div class="legacy-note">Nenhuma ocorrência registrada.</div>';

      const occurrenceForm = Domain.canEditInvoice(invoice) && AccessControl.can('warehouse_operate') && !activeOccurrence && !['completed', 'returned'].includes(invoice.status) && !invoice.legacy
        ? `<div class="occurrence-form"><label class="a11y-visually-hidden" for="occurrenceType">Tipo de ocorrência</label><select id="occurrenceType" class="select-control">${occurrenceOptions}</select><label class="a11y-visually-hidden" for="occurrenceDescription">Descrição da ocorrência</label><input id="occurrenceDescription" type="text" maxlength="180" placeholder="Descreva a ocorrência..."/><button class="button button--danger-outline button--small" type="button" data-action="add-occurrence" data-invoice-id="${Html.attribute(invoice.id)}">Registrar e enviar para Compras</button></div>`
        : '';

      const purchasingForm = Domain.canEditInvoice(invoice) && AccessControl.can('purchase_treat') && activeOccurrence && invoice.status === 'divergence' && !invoice.legacy
        ? `<div class="purchase-treatment"><div class="purchase-treatment__heading"><span><i data-lucide="handshake"></i></span><div><strong>Tratativa de Compras</strong><small>Registre o acordo realizado com o fornecedor antes de liberar ou rejeitar a mercadoria.</small></div></div><div class="form-field"><label class="form-field__label" for="purchaseTreatment">Solução / tratativa proposta</label><textarea id="purchaseTreatment" rows="4" maxlength="500" placeholder="Ex.: fornecedor autorizou substituição das peças avariadas no próximo envio..."></textarea></div><div class="purchase-treatment__actions"><button class="button button--primary" type="button" data-action="purchase-resolve" data-invoice-id="${Html.attribute(invoice.id)}"><i data-lucide="circle-check"></i>Resolver e devolver ao Almoxarifado</button><button class="button button--danger-outline" type="button" data-action="purchase-reject" data-invoice-id="${Html.attribute(invoice.id)}"><i data-lucide="package-x"></i>Rejeitar NF / Devolução</button></div></div>`
        : '';

      const returnForm = '';

      const returnSummary = ['return_awaiting_double_check', 'returned'].includes(invoice.status)
        ? `<div class="return-summary"><div class="detail-grid"><div class="detail-field"><span>Situação</span><strong>${Templates.statusPill(invoice.status)}</strong></div><div class="detail-field"><span>Decisão de Compras</span><strong>${Html.escape(DateUtils.formatDateTime(invoice.returnApprovedAt))}</strong></div><div class="detail-field"><span>Responsável Compras</span><strong>${Html.escape(invoice.returnApprovedBy || '—')}</strong></div><div class="detail-field"><span>Segundo check da devolução</span><strong>${Html.escape(DateUtils.formatDateTime(invoice.returnedAt))}</strong></div><div class="detail-field"><span>Responsável pelo segundo check</span><strong>${Html.escape(invoice.returnedBy || '—')}</strong></div><div class="detail-field"><span>Classificação</span><strong>${Html.escape(Domain.getOccurrenceTypeLabel(invoice.returnOccurrenceType) || '—')}</strong></div><div class="detail-field detail-field--full"><span>Motivo</span><strong>${Html.escape(invoice.returnReason || '—')}</strong></div></div></div>`
        : '';

      return `${legacyNotice}
        <section class="detail-section">
          <h4 class="detail-section__title">Identificação fiscal</h4>
          <div class="detail-grid">
            <div class="detail-field"><span>Situação</span><strong>${Templates.statusPill(invoice.status, invoice.legacy)}</strong></div>
            <div class="detail-field"><span>NF / Série</span><strong>${Html.escape(Format.invoiceNumber(invoice.number))} / ${Html.escape(Format.series(invoice.series))}</strong></div>
            <div class="detail-field"><span>Modelo</span><strong>${Html.escape(invoice.model || '—')}</strong></div>
            <div class="detail-field"><span>UF</span><strong>${Html.escape(invoice.uf || '—')}</strong></div>
            <div class="detail-field detail-field--full"><span>Chave NF-e</span><strong class="key-box">${Html.escape(invoice.accessKey || 'Não disponível no registro legado')}</strong></div>
          </div>
        </section>
        <section class="detail-section">
          <h4 class="detail-section__title">Emitente</h4>
          <div class="detail-grid">
            <div class="detail-field detail-field--full"><span>Fornecedor</span><strong>${Html.escape(Domain.getSupplierDisplay(invoice))}</strong></div>
            <div class="detail-field"><span>CNPJ</span><strong>${Html.escape(invoice.cnpj ? Format.cnpj(invoice.cnpj) : '—')}</strong></div>
            <div class="detail-field"><span>Unidade</span><strong>${Html.escape(invoice.unitName)}</strong></div>
          </div>
        </section>
        <section class="detail-section">
          <h4 class="detail-section__title">Transporte</h4>
          <div class="detail-grid">
            <div class="detail-field"><span>Motorista</span><strong>${Html.escape(invoice.driverName || '—')}</strong></div>
            <div class="detail-field"><span>CPF / RG</span><strong>${Html.escape(invoice.driverDocument || '—')}</strong></div>
            <div class="detail-field"><span>Veículo / placa</span><strong>${Html.escape(invoice.vehicle || '—')}</strong></div>
          </div>
        </section>
        <section class="detail-section">
          <h4 class="detail-section__title">Tempos operacionais</h4>
          <div class="detail-grid">
            <div class="detail-field"><span>Entrada</span><strong>${Html.escape(DateUtils.formatDateTime(invoice.entryAt))}</strong></div>
            <div class="detail-field"><span>Início recebimento</span><strong>${Html.escape(DateUtils.formatDateTime(invoice.receivingStartedAt))}</strong></div>
            <div class="detail-field"><span>Recebimento</span><strong>${Html.escape(DateUtils.formatDateTime(invoice.receivedAt))}</strong></div>
            <div class="detail-field"><span>Decisão de devolução</span><strong>${Html.escape(DateUtils.formatDateTime(invoice.returnApprovedAt))}</strong></div>
            <div class="detail-field"><span>Devolução</span><strong>${Html.escape(DateUtils.formatDateTime(invoice.returnedAt))}</strong></div>
            <div class="detail-field"><span>Segundo check</span><strong>${Html.escape(DateUtils.formatDateTime(invoice.doubleCheckAt))}</strong></div>
            <div class="detail-field"><span>Tempo de recebimento</span><strong>${Html.escape(Domain.formatReceivingDuration(invoice))}</strong></div>
            <div class="detail-field"><span>Ciclo total</span><strong>${Html.escape(Domain.formatInvoiceCycle(invoice))}</strong></div>
          </div>
        </section>
        ${(returnForm || returnSummary) ? `<section class="detail-section"><h4 class="detail-section__title">Devolução</h4><div class="return-panel">${returnSummary || returnForm}</div></section>` : ''}
        <section class="detail-section"><h4 class="detail-section__title">Histórico e auditoria</h4>${auditHtml}</section>
        <section class="detail-section"><h4 class="detail-section__title">Ocorrências</h4>${occurrenceHtml}${occurrenceForm}${purchasingForm}${activeOccurrence ? '<p class="form-field__help">A ocorrência em aberto bloqueia o avanço operacional e está aguardando tratativa de Compras.</p>' : ''}</section>`;
    },

    detailFooter(invoice) {
      const buttons = [];
      const editable = Domain.canEditInvoice(invoice);
      if (editable && AccessControl.can('warehouse_operate') && invoice.status === 'entry_registered') {
        buttons.push(`<button class="button button--secondary" type="button" data-action="start-receiving" data-invoice-id="${Html.attribute(invoice.id)}">Iniciar recebimento</button>`);
      }
      if (editable && AccessControl.can('warehouse_operate') && invoice.status === 'receiving') {
        buttons.push(`<button class="button button--primary" type="button" data-action="confirm-receiving" data-invoice-id="${Html.attribute(invoice.id)}">Confirmar recebimento</button>`);
      }
      buttons.push('<button class="button button--ghost" type="button" data-action="close-detail">Fechar</button>');
      return buttons.join('');
    }
  });

  const DialogService = {
    previousFocus: new WeakMap(),

    open(dialog, focusTarget = null) {
      if (!(dialog instanceof HTMLDialogElement)) return;
      this.previousFocus.set(dialog, document.activeElement);
      if (!dialog.open) dialog.showModal();
      window.requestAnimationFrame(() => {
        const target = focusTarget || dialog.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        target?.focus();
      });
    },

    close(dialog) {
      if (!(dialog instanceof HTMLDialogElement) || !dialog.open) return;
      dialog.close();
      const previous = this.previousFocus.get(dialog);
      if (previous instanceof HTMLElement && document.contains(previous)) previous.focus();
    }
  };

  const UI = Object.freeze({
    getPreferredTheme() {
      return 'light';
    },

    applyTheme(theme) {
      const normalized = theme === 'dark' ? 'dark' : 'light';
      document.documentElement.dataset.theme = normalized;
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      themeMeta?.setAttribute('content', normalized === 'dark' ? '#0e151d' : '#123b63');
    },

    updateFullscreenButton() {
      const active = Boolean(document.fullscreenElement);
      const label = active ? 'Sair da tela cheia' : 'Ativar tela cheia';
      Dom.refs.fullscreenToggle?.setAttribute('title', label);
      Dom.refs.fullscreenToggle?.setAttribute('aria-label', label);
    },

    updateClock() {
      const clock = Dom.refs.liveClock;
      if (!clock) return;
      const now = new Date();
      const currentDayKey = DateUtils.toKey(now);
      const previousDayKey = AppState.currentDayKey;
      AppState.currentDayKey = currentDayKey;
      const date = DATE_FORMATTERS.fullDate.format(now);
      const time = DATE_FORMATTERS.time.format(now);
      const strong = document.createElement('strong');
      strong.textContent = time;
      clock.replaceChildren(document.createTextNode(`${date} · `), strong);
      clock.dateTime = now.toISOString();

      if (previousDayKey && previousDayKey !== currentDayKey && AppState.currentUser && AppState.data) {
        const metrics = Domain.calculateMetrics(Domain.getUnitInvoices());
        Dom.setText(Dom.refs.gateTodayCount, metrics.entriesToday.length);
        Dom.setText(Dom.refs.gateCompletedCount, metrics.finalizedToday.length);
      }
    },

    setScanFeedback(type, title, message) {
      const feedback = Dom.refs.scanFeedback;
      if (!feedback) return;
      const finishRefresh = MotionController.prepareRefresh(feedback);
      const icon = type === 'success' ? Html.iconCheck() : type === 'error' ? Html.iconAlert() : type === 'warning' ? Html.iconClock() : Html.iconBarcode();
      feedback.className = `scan-feedback scan-feedback--${Html.attribute(type)} ui-refreshable ui-soft-refresh`;
      Dom.setHtml(feedback, `<span class="scan-feedback__icon">${icon}</span><div><strong>${Html.escape(title)}</strong><span>${Html.escape(message)}</span></div>`);
      finishRefresh();
    },

    toast(type, title, message) {
      const container = Dom.refs.toastContainer;
      if (!container) return;

      const icon = type === 'success' ? Html.iconCheck() : type === 'error' ? Html.iconAlert() : Html.iconClock();
      const toast = document.createElement('article');
      toast.className = `toast toast--${type}`;
      toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
      toast.innerHTML = `<span class="toast__icon">${icon}</span><div class="toast__copy"><strong>${Html.escape(title)}</strong><small>${Html.escape(message)}</small></div><button class="toast__close" type="button" data-action="close-toast" aria-label="Fechar aviso">×</button>`;
      container.appendChild(toast);
      IconService.refresh(toast);
      window.setTimeout(() => toast.remove(), CONFIG.toastDurationMs);
    },

    keepScannerReady({ select = false } = {}) {
      window.setTimeout(() => {
        const input = Dom.refs.scanInput;
        if (AppState.activeView !== 'gate' || !input || input.disabled) return;
        input.focus({ preventScroll: true });
        if (select) input.select();
        else {
          const end = input.value.length;
          input.setSelectionRange(end, end);
        }
      }, 30);
    },

    renderLastAction(invoice, actionLabel) {
      const container = Dom.refs.lastAction;
      if (!container) return;
      const finishRefresh = MotionController.prepareRefresh(container);
      const status = STATUS[invoice.status] || STATUS.entry_registered;
      container.className = 'last-action ui-refreshable ui-soft-refresh';
      Dom.setHtml(container, `<header class="last-action__header"><div><p class="eyebrow">${Html.escape(actionLabel.toUpperCase())}</p><h3 class="last-action__number">NF ${Html.escape(Format.invoiceNumber(invoice.number))}</h3></div>${Templates.statusPill(invoice.status, invoice.legacy)}</header>
        <div class="last-action__grid">
          <div class="detail-box"><span>Fornecedor</span><strong>${Html.escape(Domain.getSupplierDisplay(invoice))}</strong></div>
          <div class="detail-box"><span>CNPJ</span><strong>${Html.escape(invoice.cnpj ? Format.cnpj(invoice.cnpj) : '—')}</strong></div>
          <div class="detail-box"><span>Entrada</span><strong>${Html.escape(DateUtils.formatDateTime(invoice.entryAt))}</strong></div>
          <div class="detail-box"><span>Situação</span><strong>${Html.escape(status.label)}</strong></div>
          <div class="detail-box"><span>Motorista</span><strong>${Html.escape(invoice.driverName || '—')}</strong></div>
          <div class="detail-box"><span>Veículo</span><strong>${Html.escape(invoice.vehicle || '—')}</strong></div>
        </div>`);
      finishRefresh();
    }
  });


  const MotionController = Object.freeze({
    prefersReducedMotion() {
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    },

    wait(ms) {
      return new Promise(resolve => window.setTimeout(resolve, ms));
    },

    nextPaint(frames = 2) {
      return new Promise(resolve => {
        const step = remaining => {
          if (remaining <= 0) {
            resolve();
            return;
          }
          window.requestAnimationFrame(() => step(remaining - 1));
        };
        step(frames);
      });
    },

    async waitForElementMotion(element, timeoutMs = 1200) {
      if (!(element instanceof Element) || this.prefersReducedMotion()) return;
      await this.nextPaint(1);
      if (typeof element.getAnimations !== 'function') {
        await this.wait(Math.min(timeoutMs, 250));
        return;
      }

      let motionList;
      try {
        motionList = element.getAnimations({ subtree: true });
      } catch {
        motionList = element.getAnimations();
      }
      const animations = motionList.filter(animation => {
        if (!['pending', 'running'].includes(animation.playState)) return false;
        try {
          const timing = animation.effect?.getComputedTiming?.();
          return !timing || Number.isFinite(timing.endTime);
        } catch {
          return true;
        }
      });
      if (!animations.length) return;

      await Promise.race([
        Promise.allSettled(animations.map(animation => animation.finished)),
        this.wait(timeoutMs)
      ]);
    },

    async waitForLoginMedia() {
      const video = document.getElementById('loginBackgroundVideo');
      if (!(video instanceof HTMLVideoElement)) return;

      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      if (this.prefersReducedMotion()) {
        video.pause();
        return;
      }

      const playback = video.play();
      if (playback && typeof playback.catch === 'function') playback.catch(() => undefined);
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;

      await Promise.race([
        new Promise(resolve => {
          const finish = () => resolve();
          video.addEventListener('loadeddata', finish, { once: true });
          video.addEventListener('error', finish, { once: true });
        }),
        this.wait(900)
      ]);
    },

    async revealLogin() {
      const initialPaint = document.documentElement.classList.contains('login-initial');
      const mediaPromise = this.waitForLoginMedia();

      if (initialPaint) {
        // A primeira abertura ja nasce completa sobre o poster. O video substitui o poster
        // quando estiver pronto, sem ocultar/reexibir os blocos de informacao e acesso.
        document.documentElement.classList.remove('login-booting');
        document.documentElement.classList.add('login-ready');
        await this.nextPaint(1);
        await Promise.race([mediaPromise, this.wait(180)]);
        return;
      }

      await mediaPromise;
      if (!this.prefersReducedMotion()) await this.nextPaint(2);
      document.documentElement.classList.remove('login-booting');
      document.documentElement.classList.add('login-ready');
      await this.waitForElementMotion(Dom.refs.loginScreen, 1100);
    },

    prepareApp() {
      const app = Dom.refs.appShell;
      if (!app) return;
      app.classList.remove('app--revealing', 'app--entering', 'app--exiting');
      app.classList.add('app--mounting');
    },

    async revealApp() {
      const app = Dom.refs.appShell;
      if (!app) return;
      if (!this.prefersReducedMotion()) await this.nextPaint(2);
      app.classList.remove('app--mounting');
      app.classList.add('app--revealing');
      await this.waitForElementMotion(app, 1100);
    },

    prepareRefresh(...elements) {
      if (this.prefersReducedMotion() || Dom.refs.appShell?.hidden || Dom.refs.appShell?.classList.contains('app--mounting')) return () => {};
      const targets = [...new Set(elements.filter(Boolean).map(element => {
        if (!(element instanceof HTMLElement)) return null;
        const view = element.closest('.view');
        if (view?.hidden) return null;
        return element;
      }).filter(Boolean))];
      if (!targets.length) return () => {};

      targets.forEach(target => target.classList.add('ui-refreshable', 'ui-soft-refresh'));
      let released = false;
      return () => {
        if (released) return;
        released = true;
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
          targets.forEach(target => target.classList.remove('ui-soft-refresh'));
        }));
      };
    }
  });

  const Renderer = Object.freeze({
    renderAll() {
      if (!AppState.currentUser) return;
      AccessControl.applyUiAccess();
      UnitScopeController.renderState();
      Renderer.renderUserContext();
      Renderer.renderDashboard();
      Renderer.renderGate();
      Renderer.renderWarehouse();
      Renderer.renderPurchases();
      Renderer.renderTraceability();
      Renderer.renderAnalytics();
      Renderer.renderSettings();
      Renderer.renderNavigationCounts();
    },

    renderChartsOnly() {
      if (!AppState.currentUser) return;
      Renderer.renderDashboardCharts();
      Renderer.renderAnalytics();
    },

    renderUserContext() {
      const { name, role, initials } = AppState.currentUser;
      const homeUnit = Domain.getCurrentUnit();
      const viewedUnit = Domain.getViewedUnit();
      Dom.setText(Dom.refs.headerUnit, homeUnit.name);
      Dom.setText(Dom.refs.headerUser, name);
      Dom.setText(Dom.refs.headerRole, `${role} · ${homeUnit.name}`);
      if (Dom.refs.headerRole) Dom.refs.headerRole.title = `${role} · ${homeUnit.name}`;
      Dom.setText(Dom.refs.menuUserName, name);
      Dom.setText(Dom.refs.menuUserUnit, `${homeUnit.name} · unidade de vínculo`);
      Dom.setText(Dom.refs.gateUnit, `${viewedUnit.name}${Domain.isViewingHomeUnit() ? '' : ' · consulta'}`);
      Dom.setText(Dom.refs.userAvatar, initials);
    },

    renderNavigationCounts() {
      const invoices = Domain.getUnitInvoices();
      Dom.setText(Dom.refs.navGateCount, invoices.filter(item => ['awaiting_double_check', 'return_awaiting_double_check'].includes(item.status)).length);
      Dom.setText(Dom.refs.navWarehouseCount, invoices.filter(item => ['entry_registered', 'receiving'].includes(item.status)).length);
      Dom.setText(Dom.refs.navPurchasesCount, invoices.filter(item => item.status === 'divergence' && Domain.getActiveOccurrence(item)).length);
    },

    renderDashboard() {
      const finishRefresh = MotionController.prepareRefresh(
        document.querySelector('#dashboard .kpi-grid'),
        document.querySelector('#dashboard .dashboard-grid')
      );
      const invoices = Domain.getUnitInvoices();
      const metrics = Domain.calculateMetrics(invoices);
      Dom.setText(Dom.refs.kpiEntriesToday, metrics.firstChecks.length);
      Dom.setText(Dom.refs.kpiEntriesCaption, 'validações acumuladas na Portaria');
      Dom.setText(Dom.refs.kpiAwaitingReceiving, metrics.awaitingWarehouse.length);
      Dom.setText(Dom.refs.kpiAwaitingDouble, metrics.awaitingDouble.length);
      Dom.setText(Dom.refs.kpiCompletedToday, metrics.finalizedChecks.length);
      Dom.setText(Dom.refs.kpiAvgReceiving, DateUtils.formatDuration(metrics.avgReceivingMs));
      Dom.setText(Dom.refs.kpiAvgCycle, DateUtils.formatDuration(metrics.avgCycleMs));
      Renderer.renderDashboardCharts();
      Renderer.renderAttentionList(invoices);
      finishRefresh();
    },

    renderDashboardCharts() {
      if (AppState.deferChartRendering) return;
      const invoices = Domain.getUnitInvoices();
      Charts.renderBar(Dom.refs.dashboardEntriesChart, Charts.buildDailyVolume(invoices, 7));
      Charts.renderStatusDonut(Dom.refs.dashboardStatusDonut, Dom.refs.dashboardStatusLegend, Dom.refs.dashboardStatusCenter, invoices);
    },

    renderAttentionList(invoices) {
      const slaMinutes = Domain.getSlaMinutes(AppState.viewUnitId);
      const attention = invoices
        .filter(invoice => ['divergence', 'return_awaiting_double_check'].includes(invoice.status) || Domain.isReceivingOverdue(invoice, slaMinutes))
        .sort((first, second) => {
          if (first.status === 'divergence' && second.status !== 'divergence') return -1;
          if (second.status === 'divergence' && first.status !== 'divergence') return 1;
          return new Date(first.entryAt) - new Date(second.entryAt);
        })
        .slice(0, 6);

      if (!attention.length) {
        Dom.setHtml(Dom.refs.attentionList, Templates.emptyState('Nenhuma pendência crítica', 'Não há tratativas de Compras, devoluções aguardando saída ou recebimentos com prazo excedido neste momento.'));
        return;
      }

      const html = attention.map(invoice => {
        const divergence = invoice.status === 'divergence';
        const returnPending = invoice.status === 'return_awaiting_double_check';
        const elapsed = Date.now() - new Date(invoice.entryAt).getTime();
        const label = returnPending ? 'Devolução aprovada · aguardando segundo check' : divergence ? 'Aguardando tratativa de Compras' : `Prazo excedido em ${DateUtils.formatDuration(elapsed - slaMinutes * 60000)}`;
        const dotClass = (divergence || returnPending) ? 'attention-row__dot attention-row__dot--danger' : 'attention-row__dot';
        const badgeClass = (divergence || returnPending) ? 'sla-badge sla-badge--overdue' : 'sla-badge';

        return `<article class="attention-row">
          <span class="${dotClass}" aria-hidden="true"></span>
          <strong>NF ${Html.escape(Format.invoiceNumber(invoice.number))}</strong>
          <span class="attention-row__meta">${Html.escape(Domain.getSupplierDisplay(invoice))}</span>
          <span class="attention-row__meta">${Html.escape(DateUtils.formatDateTime(invoice.entryAt))}</span>
          <span class="${badgeClass}">${Html.escape(label)}</span>
          <button class="attention-row__action" type="button" data-action="open-invoice" data-invoice-id="${Html.attribute(invoice.id)}">Detalhes</button>
        </article>`;
      }).join('');

      Dom.setHtml(Dom.refs.attentionList, html);
    },

    renderGate() {
      const metrics = Domain.calculateMetrics(Domain.getUnitInvoices());
      const editable = Domain.isViewingHomeUnit() && AccessControl.can('gate_operate');
      Dom.setText(Dom.refs.gateTodayCount, metrics.entriesToday.length);
      Dom.setText(Dom.refs.gateQueueCount, metrics.awaitingWarehouse.length);
      Dom.setText(Dom.refs.gateDoubleCount, metrics.awaitingDouble.length);
      Dom.setText(Dom.refs.gateCompletedCount, metrics.finalizedToday.length);
      [Dom.refs.scanInput, Dom.refs.processScan, Dom.refs.clearScan, Dom.refs.driverName, Dom.refs.driverDocument, Dom.refs.vehicle, Dom.refs.clearDriver].forEach(element => {
        if (element) element.disabled = !editable;
      });
      Dom.refs.transportData?.classList.toggle('transport-data--readonly', !editable);
      if (!editable) {
        Dom.refs.scanFeedback.dataset.readonly = 'true';
        const message = !Domain.isViewingHomeUnit()
          ? `Visualizando ${Domain.getViewedUnit().name}. Alterações permanecem bloqueadas fora da sua unidade de vínculo.`
          : 'Seu perfil pode acompanhar a Portaria, mas somente Portaria e Fiscal podem registrar ou concluir NF-e.';
        UI.setScanFeedback('idle', 'Modo consulta', message);
      } else if (Dom.refs.scanFeedback?.dataset.readonly === 'true') {
        delete Dom.refs.scanFeedback.dataset.readonly;
        UI.setScanFeedback('idle', 'Aguardando leitura', 'Primeira leitura registra a entrada. Após o recebimento, uma nova leitura realiza o segundo check e conclui o fluxo.');
      }
    },

    renderWarehouse() {
      const finishRefresh = MotionController.prepareRefresh(Dom.refs.warehouseTableBody?.closest('.table-panel__viewport'));
      const invoices = Domain.getUnitInvoices();
      const open = invoices.filter(item => ['entry_registered', 'receiving', 'divergence'].includes(item.status));
      const awaiting = invoices.filter(item => ['awaiting_double_check', 'return_awaiting_double_check'].includes(item.status));
      const returned = invoices.filter(item => item.status === 'returned');

      Dom.setText(Dom.refs.warehouseOpenCount, open.length);
      Dom.setText(Dom.refs.warehouseAwaitingCount, awaiting.length);
      Dom.setText(Dom.refs.warehouseReturnedCount, returned.length);
      Dom.setText(Dom.refs.warehouseAllCount, invoices.length);
      const slaMinutes = Domain.getSlaMinutes(AppState.viewUnitId);
      Dom.setText(Dom.refs.warehouseSla, `${slaMinutes} min`);
      if (Dom.refs.slaMinutes) {
        Dom.refs.slaMinutes.value = String(slaMinutes);
        Dom.refs.slaMinutes.disabled = !Domain.isViewingHomeUnit() || !AccessControl.can('sla_manage');
      }
      if (Dom.refs.saveSla) Dom.refs.saveSla.disabled = !Domain.isViewingHomeUnit() || !AccessControl.can('sla_manage');

      const filtered = invoices
        .filter(invoice => {
          if (AppState.warehouseFilter === 'open') return ['entry_registered', 'receiving', 'divergence'].includes(invoice.status);
          if (AppState.warehouseFilter === 'awaiting') return ['awaiting_double_check', 'return_awaiting_double_check'].includes(invoice.status);
          if (AppState.warehouseFilter === 'returned') return invoice.status === 'returned';
          return true;
        })
        .filter(invoice => !AppState.warehouseSearch || Domain.getInvoiceSearchText(invoice).includes(AppState.warehouseSearch))
        .sort((first, second) => {
          if (first.status === 'completed' && second.status !== 'completed') return 1;
          if (second.status === 'completed' && first.status !== 'completed') return -1;
          return new Date(first.entryAt) - new Date(second.entryAt);
        });

      Dom.setHtml(Dom.refs.warehouseTableBody, filtered.map(Templates.warehouseRow).join(''));
      Dom.refs.warehouseEmpty?.classList.toggle('empty-state--visible', filtered.length === 0);
      finishRefresh();
    },

    renderPurchases() {
      const finishRefresh = MotionController.prepareRefresh(Dom.refs.purchasesTableBody?.closest('.table-panel__viewport'));
      const invoices = Domain.getPurchasingInvoices();
      const todayKey = DateUtils.toKey(new Date());
      const pending = invoices.filter(invoice => invoice.status === 'divergence' && Domain.getActiveOccurrence(invoice));
      const handledToday = invoices.flatMap(invoice => (invoice.occurrences || []).map(occurrence => ({ invoice, occurrence })))
        .filter(item => item.occurrence.purchaseHandledAt && DateUtils.toKey(new Date(item.occurrence.purchaseHandledAt)) === todayKey);
      const resolvedToday = handledToday.filter(item => item.occurrence.purchaseDecision === 'resolved');
      const rejectedToday = handledToday.filter(item => item.occurrence.purchaseDecision === 'rejected');

      Dom.setText(Dom.refs.purchasesHeaderCount, pending.length);
      Dom.setText(Dom.refs.purchasesPendingCount, pending.length);
      Dom.setText(Dom.refs.purchasesResolvedCount, resolvedToday.length);
      Dom.setText(Dom.refs.purchasesRejectedCount, rejectedToday.length);

      const filtered = invoices
        .filter(invoice => {
          const occurrence = Domain.getLatestPurchasingOccurrence(invoice);
          if (!occurrence) return false;
          if (AppState.purchasesFilter === 'pending') return !occurrence.resolvedAt;
          if (AppState.purchasesFilter === 'resolved') return Boolean(occurrence.resolvedAt && occurrence.purchaseDecision === 'resolved');
          if (AppState.purchasesFilter === 'returned') return Boolean(occurrence.resolvedAt && occurrence.purchaseDecision === 'rejected');
          return true;
        })
        .filter(invoice => !AppState.purchasesSearch || Domain.getInvoiceSearchText(invoice).includes(AppState.purchasesSearch) || (Domain.getLatestPurchasingOccurrence(invoice)?.description || '').toLocaleLowerCase('pt-BR').includes(AppState.purchasesSearch))
        .sort((first, second) => {
          const firstOccurrence = Domain.getLatestPurchasingOccurrence(first);
          const secondOccurrence = Domain.getLatestPurchasingOccurrence(second);
          const firstPending = firstOccurrence && !firstOccurrence.resolvedAt;
          const secondPending = secondOccurrence && !secondOccurrence.resolvedAt;
          if (firstPending !== secondPending) return firstPending ? -1 : 1;
          return new Date(secondOccurrence?.createdAt || second.entryAt) - new Date(firstOccurrence?.createdAt || first.entryAt);
        });

      Dom.setHtml(Dom.refs.purchasesTableBody, filtered.map(Templates.purchasesRow).join(''));
      Dom.refs.purchasesEmpty?.classList.toggle('empty-state--visible', filtered.length === 0);
      finishRefresh();
    },

    renderTraceability() {
      const finishRefresh = MotionController.prepareRefresh(
        Dom.refs.traceTableBody?.closest('.table-panel__viewport'),
        Dom.refs.tracePagination
      );
      const filtered = Domain.getFilteredTraceInvoices();
      const viewedUnit = Domain.getViewedUnit();
      Dom.setText(Dom.refs.traceFilterHint, `Filtros aplicados a ${viewedUnit.name}${Domain.isViewingHomeUnit() ? '' : ' · consulta'}`);
      const totalPages = Math.max(1, Math.ceil(filtered.length / CONFIG.pageSize));
      AppState.trace.page = Math.min(AppState.trace.page, totalPages);
      const start = (AppState.trace.page - 1) * CONFIG.pageSize;
      const pageItems = filtered.slice(start, start + CONFIG.pageSize);

      Dom.setText(Dom.refs.traceResultSummary, `${filtered.length} ${filtered.length === 1 ? 'registro encontrado' : 'registros encontrados'}`);
      Dom.setText(Dom.refs.tracePageInfo, `Página ${AppState.trace.page} de ${totalPages}`);
      Dom.refs.tracePrev.disabled = AppState.trace.page <= 1;
      Dom.refs.traceNext.disabled = AppState.trace.page >= totalPages;
      Dom.setHtml(Dom.refs.traceTableBody, pageItems.map(Templates.traceRow).join(''));
      Dom.refs.traceEmpty?.classList.toggle('empty-state--visible', pageItems.length === 0);
      finishRefresh();
    },

    renderAnalytics() {
      const finishRefresh = MotionController.prepareRefresh(
        document.querySelector('#analytics .analytics-summary'),
        document.querySelector('#analytics .analytics-grid')
      );
      const invoices = Domain.getInvoicesInLastDays(Domain.getUnitInvoices(), AppState.analyticsPeriod);
      const metrics = Domain.calculateMetrics(invoices);
      const completed = invoices.filter(item => item.status === 'completed').length;

      Dom.setText(Dom.refs.analyticsVolume, invoices.length);
      Dom.setText(Dom.refs.analyticsCompletionRate, invoices.length ? `${Math.round((completed / invoices.length) * 100)}%` : '0%');
      Dom.setText(Dom.refs.analyticsSlaRate, metrics.slaRate === null ? '—' : `${Math.round(metrics.slaRate)}%`);
      Dom.setText(Dom.refs.analyticsOpenBacklog, metrics.openBacklog.length);
      Dom.setText(Dom.refs.analyticsAvgReceiving, DateUtils.formatDuration(metrics.avgReceivingMs));
      Dom.setText(Dom.refs.analyticsAvgCycle, DateUtils.formatDuration(metrics.avgCycleMs));

      if (!AppState.deferChartRendering) {
        Charts.renderThroughput(Dom.refs.analyticsEntriesChart, Charts.buildDailyFlow(invoices, AppState.analyticsPeriod));
        Charts.renderStatusDonut(Dom.refs.analyticsStatusDonut, Dom.refs.analyticsStatusLegend, Dom.refs.analyticsStatusCenter, invoices);
        Charts.renderHourly(invoices);
        Charts.renderCycle(invoices, AppState.analyticsPeriod);
      }
      finishRefresh();
    },

    renderSettings() {
      const canManageSettings = AccessControl.can('settings_manage');
      [Dom.refs.supplierCnpj, Dom.refs.supplierName, Dom.refs.saveSupplier, Dom.refs.supplierFile, Dom.refs.downloadSupplierTemplate, Dom.refs.driverSettingsDocument, Dom.refs.driverSettingsName, Dom.refs.driverSettingsVehicle, Dom.refs.saveDriver, Dom.refs.newOccurrenceType, Dom.refs.addOccurrenceType].forEach(element => {
        if (element) element.disabled = !canManageSettings;
      });
      const supplierFileLabel = document.querySelector('label[for="supplierFile"]');
      if (supplierFileLabel) {
        supplierFileLabel.setAttribute('aria-disabled', String(!canManageSettings));
        supplierFileLabel.classList.toggle('button--disabled', !canManageSettings);
      }
      if (Dom.refs.supplierImportFeedback) {
        Dom.setText(Dom.refs.supplierImportFeedback, '');
        Dom.refs.supplierImportFeedback.hidden = true;
      }
      Renderer.renderSupplierSettings();
      Renderer.renderDriverSettings();
      Renderer.renderOccurrenceTypeSettings();
    },

    renderSupplierSettings() {
      const finishRefresh = MotionController.prepareRefresh(Dom.refs.supplierList);
      const canManageSettings = AccessControl.can('settings_manage');
      const query = String(Dom.refs.supplierSearch?.value || '').trim().toLocaleLowerCase('pt-BR');
      const suppliers = [...AppState.data.settings.suppliers]
        .sort((first, second) => first.name.localeCompare(second.name, 'pt-BR'))
        .filter(item => !query || `${item.name} ${item.cnpj} ${Format.cnpj(item.cnpj)}`.toLocaleLowerCase('pt-BR').includes(query));
      const html = suppliers.length
        ? suppliers.map(item => `<div class="parameter-row"><div class="parameter-row__copy"><strong>${Html.escape(item.name)}</strong><small>${Html.escape(Format.cnpj(item.cnpj))}</small></div>${canManageSettings ? `<button class="button button--danger-outline button--small" type="button" data-action="delete-supplier" data-supplier-cnpj="${Html.attribute(item.cnpj)}">Excluir</button>` : ''}</div>`).join('')
        : `<div class="legacy-note">${query ? 'Nenhum fornecedor corresponde à pesquisa.' : 'Nenhum fornecedor cadastrado.'}</div>`;
      Dom.setHtml(Dom.refs.supplierList, html);
      finishRefresh();
    },

    renderDriverSettings() {
      const finishRefresh = MotionController.prepareRefresh(Dom.refs.driverSettingsList);
      const canManageSettings = AccessControl.can('settings_manage');
      const query = String(Dom.refs.driverSettingsSearch?.value || '').trim().toLocaleLowerCase('pt-BR');
      const drivers = [...AppState.data.settings.drivers]
        .sort((first, second) => first.name.localeCompare(second.name, 'pt-BR'))
        .filter(driver => {
          if (!query) return true;
          const vehicle = String(driver.vehicle || '');
          return `${driver.name} ${driver.document} ${vehicle}`.toLocaleLowerCase('pt-BR').includes(query);
        });

      const html = drivers.length
        ? drivers.map(driver => {
            const vehicle = String(driver.vehicle || '').trim();
            const key = DriverDirectory.documentKey(driver.document);
            return `<div class="parameter-row parameter-row--driver">
              <div class="parameter-row__copy">
                <strong>${Html.escape(driver.name)}</strong>
                <small>CPF / RG: ${Html.escape(driver.document)}${vehicle ? ` · Veículo: ${Html.escape(vehicle)}` : ''}</small>
              </div>
              ${canManageSettings ? `<button class="button button--danger-outline button--small" type="button" data-action="delete-driver" data-driver-key="${Html.attribute(key)}">Excluir</button>` : ''}
            </div>`;
          }).join('')
        : `<div class="legacy-note">${query ? 'Nenhum motorista corresponde à pesquisa.' : 'Nenhum motorista cadastrado. O Fiscal pode adicionar um vínculo acima ou a Portaria pode criar o primeiro vínculo ao registrar uma nova NF-e.'}</div>`;

      Dom.setHtml(Dom.refs.driverSettingsList, html);
      finishRefresh();
    },

    renderOccurrenceTypeSettings() {
      const finishRefresh = MotionController.prepareRefresh(Dom.refs.occurrenceTypeList);
      const canManageSettings = AccessControl.can('settings_manage');
      const query = String(Dom.refs.occurrenceTypeSearch?.value || '').trim().toLocaleLowerCase('pt-BR');
      const types = AppState.data.settings.occurrenceTypes
        .filter(item => !query || item.label.toLocaleLowerCase('pt-BR').includes(query));
      const html = types.length
        ? types.map(item => `<div class="parameter-row"><div class="parameter-row__copy"><strong>${Html.escape(item.label)}</strong></div>${canManageSettings ? `<button class="button button--danger-outline button--small" type="button" data-action="delete-occurrence-type" data-occurrence-type-id="${Html.attribute(item.id)}">Excluir</button>` : ''}</div>`).join('')
        : `<div class="legacy-note">${query ? 'Nenhum tipo de ocorrência corresponde à pesquisa.' : 'Nenhum tipo de ocorrência cadastrado.'}</div>`;
      Dom.setHtml(Dom.refs.occurrenceTypeList, html);
      finishRefresh();
    }
  });

  const Charts = Object.freeze({
    instances: new Map(),

    buildDailyVolume(invoices, days) {
      return Charts.buildDailyFlow(invoices, days).map(item => ({ key: item.key, label: item.label, value: item.entries }));
    },

    buildDailyFlow(invoices, days) {
      const result = [];
      const today = DateUtils.startOfDay(new Date());

      for (let offset = days - 1; offset >= 0; offset -= 1) {
        const date = new Date(today);
        date.setDate(date.getDate() - offset);
        const key = DateUtils.toKey(date);
        result.push({
          key,
          label: new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(date),
          entries: invoices.filter(invoice => DateUtils.toKey(new Date(invoice.entryAt)) === key).length,
          completed: invoices.filter(invoice => invoice.completedAt && DateUtils.toKey(new Date(invoice.completedAt)) === key).length
        });
      }

      return result;
    },

    css(variable, fallback) {
      const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
      return value || fallback;
    },

    palette() {
      return {
        brand: Charts.css('--color-brand-600', '#246d8c'),
        brandStrong: Charts.css('--color-brand-800', '#183d4d'),
        brandSoft: Charts.css('--color-brand-100', '#e4f6f8'),
        text: Charts.css('--color-text', '#17212b'),
        muted: Charts.css('--color-text-muted', '#667085'),
        border: Charts.css('--color-border-soft', '#dce9ed'),
        surface: Charts.css('--color-surface', '#ffffff'),
        surfaceMuted: Charts.css('--color-surface-muted', '#edf5f7'),
        warning: Charts.css('--color-warning', '#b87300'),
        purple: Charts.css('--color-purple', '#6f56b3'),
        success: Charts.css('--color-success', '#168a55'),
        danger: Charts.css('--color-danger', '#c83c3c'),
        cyan: Charts.css('--color-cyan', '#16b3c9')
      };
    },

    commonOptions({ maxXTicks = 10, horizontal = false, ySuffix = '', showLegend = false } = {}) {
      const colors = Charts.palette();
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const initialMount = Dom.refs.appShell?.classList.contains('app--mounting') === true;
      const chartFontFamily = Charts.css('--font-family', 'Segoe UI, Arial, sans-serif');
      const chartPixelRatio = Math.max(window.devicePixelRatio || 1, 1);
      return {
        responsive: true,
        maintainAspectRatio: false,
        resizeDelay: 120,
        normalized: true,
        devicePixelRatio: chartPixelRatio,
        indexAxis: horizontal ? 'y' : 'x',
        animation: (reduceMotion || initialMount) ? false : { duration: 340, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        layout: { padding: { top: 4, right: 6, bottom: 0, left: 0 } },
        plugins: {
          legend: showLegend ? {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              color: colors.muted,
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 7,
              boxHeight: 7,
              padding: 16,
              font: { family: chartFontFamily, size: 12, weight: '600' }
            }
          } : { display: false },
          tooltip: {
            backgroundColor: colors.text,
            titleColor: colors.surface,
            bodyColor: colors.surface,
            padding: 12,
            cornerRadius: 8,
            titleFont: { family: chartFontFamily, size: 12, weight: '700' },
            bodyFont: { family: chartFontFamily, size: 12, weight: '500' },
            displayColors: showLegend,
            callbacks: ySuffix ? { label: context => `${context.dataset.label || 'Valor'}: ${context.parsed.y ?? context.parsed.x}${ySuffix}` } : {}
          }
        },
        scales: horizontal ? {
          x: {
            beginAtZero: true,
            grid: { color: colors.border, drawBorder: false },
            ticks: { color: colors.muted, font: { family: chartFontFamily, size: 12, weight: '600' }, precision: 0 }
          },
          y: {
            grid: { display: false },
            ticks: { color: colors.muted, font: { family: chartFontFamily, size: 12, weight: '600' } }
          }
        } : {
          x: {
            grid: { display: false },
            ticks: {
              color: colors.muted,
              font: { family: chartFontFamily, size: 12, weight: '600' },
              autoSkip: true,
              maxTicksLimit: maxXTicks,
              maxRotation: 0,
              minRotation: 0
            }
          },
          y: {
            beginAtZero: true,
            grid: { color: colors.border, drawBorder: false },
            ticks: { color: colors.muted, font: { family: chartFontFamily, size: 12, weight: '600' }, precision: 0 }
          }
        }
      };
    },

    canRender(canvas) {
      if (!(canvas instanceof HTMLCanvasElement) || !canvas.isConnected) return false;
      const view = canvas.closest('.view');
      return !view?.hidden;
    },

    removeFallback(canvas) {
      canvas?.parentElement?.querySelector('.chart-shell__fallback')?.remove();
    },

    showFallback(canvas) {
      if (!canvas?.parentElement || canvas.parentElement.querySelector('.chart-shell__fallback')) return;
      const fallback = document.createElement('p');
      fallback.className = 'chart-shell__fallback';
      fallback.textContent = 'Os dados estão disponíveis, mas a biblioteca de gráficos não pôde ser carregada.';
      canvas.parentElement.appendChild(fallback);
    },

    create(canvas, config) {
      if (!(canvas instanceof HTMLCanvasElement)) return null;
      if (!window.Chart) {
        Charts.showFallback(canvas);
        return null;
      }

      Charts.removeFallback(canvas);
      const existing = Charts.instances.get(canvas.id) || window.Chart?.getChart?.(canvas);
      if (existing && existing.config?.type === config.type) {
        existing.data = config.data;
        existing.options = config.options;
        existing.update(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'none' : undefined);
        Charts.instances.set(canvas.id, existing);
        return existing;
      }

      if (existing) {
        existing.destroy();
        Charts.instances.delete(canvas.id);
      }

      const instance = new window.Chart(canvas, config);
      Charts.instances.set(canvas.id, instance);
      return instance;
    },

    renderBar(canvas, points) {
      if (!canvas || !Charts.canRender(canvas)) return;
      const colors = Charts.palette();
      const maxTicks = points.length <= 7 ? 7 : points.length <= 14 ? 8 : 10;
      Charts.create(canvas, {
        type: 'bar',
        data: {
          labels: points.map(point => point.label),
          datasets: [{
            label: 'Entradas',
            data: points.map(point => point.value),
            backgroundColor: colors.brand,
            hoverBackgroundColor: colors.cyan,
            borderRadius: 7,
            borderSkipped: false,
            maxBarThickness: 34
          }]
        },
        options: Charts.commonOptions({ maxXTicks: maxTicks })
      });
    },

    renderThroughput(canvas, points) {
      if (!canvas || !Charts.canRender(canvas)) return;
      const colors = Charts.palette();
      const maxTicks = points.length <= 7 ? 7 : points.length <= 14 ? 8 : 10;
      Charts.create(canvas, {
        type: 'bar',
        data: {
          labels: points.map(point => point.label),
          datasets: [
            {
              label: 'Entradas',
              data: points.map(point => point.entries),
              backgroundColor: colors.brand,
              hoverBackgroundColor: colors.cyan,
              borderRadius: 6,
              borderSkipped: false,
              maxBarThickness: 28
            },
            {
              label: 'Concluídas',
              data: points.map(point => point.completed),
              backgroundColor: colors.success,
              hoverBackgroundColor: colors.success,
              borderRadius: 6,
              borderSkipped: false,
              maxBarThickness: 28
            }
          ]
        },
        options: Charts.commonOptions({ maxXTicks: maxTicks, showLegend: true })
      });
    },

    renderStatusDonut(canvas, legend, center, invoices) {
      if (!canvas || !legend || !Charts.canRender(canvas)) return;
      const order = ['entry_registered', 'receiving', 'divergence', 'awaiting_double_check', 'return_awaiting_double_check', 'completed', 'returned'];
      const counts = order.map(status => ({ status, count: invoices.filter(item => item.status === status).length }));
      const visible = counts.filter(item => item.count > 0);
      const total = counts.reduce((sum, item) => sum + item.count, 0);
      const colors = Charts.palette();
      const statusColors = {
        entry_registered: colors.warning,
        receiving: colors.brand,
        awaiting_double_check: colors.purple,
        return_awaiting_double_check: '#b24687',
        completed: colors.success,
        returned: '#c84f96',
        divergence: colors.danger
      };
      const chartItems = visible.length ? visible : [{ status: 'empty', count: 1 }];

      Charts.create(canvas, {
        type: 'doughnut',
        data: {
          labels: visible.length ? chartItems.map(item => DASHBOARD_STATUS_LABELS[item.status] || STATUS[item.status].label) : ['Sem registros'],
          datasets: [{
            data: chartItems.map(item => item.count),
            backgroundColor: visible.length ? chartItems.map(item => statusColors[item.status]) : [colors.surfaceMuted],
            borderColor: colors.surface,
            borderWidth: 3,
            hoverOffset: visible.length ? 5 : 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          resizeDelay: 120,
          animation: (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || Dom.refs.appShell?.classList.contains('app--mounting')) ? false : { duration: 260 },
          cutout: '68%',
          plugins: {
            legend: { display: false },
            tooltip: {
              enabled: visible.length > 0,
              backgroundColor: colors.text,
              titleColor: colors.surface,
              bodyColor: colors.surface,
              padding: 12,
              cornerRadius: 8,
              callbacks: { label: context => `${context.label}: ${context.parsed}` }
            }
          }
        }
      });

      if (center) center.innerHTML = `<strong>${total}</strong><span>Total</span>`;
      Dom.setHtml(legend, counts
        .filter(item => item.count > 0 || total === 0)
        .map(item => `<div class="legend-item"><i class="legend-item__dot legend-item__dot--${Html.attribute(item.status)}" aria-hidden="true"></i><span>${Html.escape(DASHBOARD_STATUS_LABELS[item.status] || STATUS[item.status].short)}</span><strong>${item.count}</strong></div>`)
        .join(''));
    },

    renderHourly(invoices) {
      if (!Charts.canRender(Dom.refs.hourlyChart)) return;
      const bins = [
        { label: '00–03h', from: 0, to: 3 },
        { label: '04–07h', from: 4, to: 7 },
        { label: '08–11h', from: 8, to: 11 },
        { label: '12–15h', from: 12, to: 15 },
        { label: '16–19h', from: 16, to: 19 },
        { label: '20–23h', from: 20, to: 23 }
      ].map(bin => ({
        ...bin,
        count: invoices.filter(invoice => {
          const hour = new Date(invoice.entryAt).getHours();
          return hour >= bin.from && hour <= bin.to;
        }).length
      }));
      const colors = Charts.palette();

      Charts.create(Dom.refs.hourlyChart, {
        type: 'bar',
        data: {
          labels: bins.map(bin => bin.label),
          datasets: [{
            label: 'Entradas',
            data: bins.map(bin => bin.count),
            backgroundColor: colors.cyan,
            hoverBackgroundColor: colors.brand,
            borderRadius: 7,
            borderSkipped: false,
            maxBarThickness: 24
          }]
        },
        options: Charts.commonOptions({ horizontal: true })
      });
    },

    renderCycle(invoices, days) {
      const daily = Charts.buildDailyFlow(invoices, days).map(day => {
        const received = invoices.filter(invoice => invoice.receivedAt && DateUtils.toKey(new Date(invoice.receivedAt)) === day.key);
        const completed = invoices.filter(invoice => invoice.completedAt && DateUtils.toKey(new Date(invoice.completedAt)) === day.key);
        const receivingDurations = received
          .map(invoice => new Date(invoice.receivedAt) - new Date(invoice.entryAt))
          .filter(value => value >= 0);
        const cycleDurations = completed
          .map(invoice => new Date(invoice.completedAt) - new Date(invoice.entryAt))
          .filter(value => value >= 0);
        return {
          ...day,
          receivingMinutes: receivingDurations.length ? Math.round(Utils.average(receivingDurations) / 60000) : null,
          cycleMinutes: cycleDurations.length ? Math.round(Utils.average(cycleDurations) / 60000) : null
        };
      });
      Charts.renderCycleLines(Dom.refs.cycleChart, daily);
    },

    renderCycleLines(canvas, points) {
      if (!canvas || !Charts.canRender(canvas)) return;
      const colors = Charts.palette();
      const maxTicks = points.length <= 7 ? 7 : points.length <= 14 ? 8 : 10;
      const options = Charts.commonOptions({ maxXTicks: maxTicks, ySuffix: ' min', showLegend: true });
      options.scales.y.ticks.callback = value => `${value}m`;
      options.interaction = { mode: 'index', intersect: false };

      Charts.create(canvas, {
        type: 'line',
        data: {
          labels: points.map(point => point.label),
          datasets: [
            {
              label: 'Até o Almoxarifado',
              data: points.map(point => point.receivingMinutes),
              borderColor: colors.cyan,
              backgroundColor: 'transparent',
              spanGaps: true,
              tension: 0.28,
              borderWidth: 2.25,
              pointRadius: 2.5,
              pointHoverRadius: 5,
              pointBackgroundColor: colors.surface,
              pointBorderColor: colors.cyan,
              pointBorderWidth: 2
            },
            {
              label: 'Ciclo total',
              data: points.map(point => point.cycleMinutes),
              borderColor: colors.brandStrong,
              backgroundColor: colors.brandSoft,
              fill: true,
              spanGaps: true,
              tension: 0.28,
              borderWidth: 2.5,
              pointRadius: 2.5,
              pointHoverRadius: 5,
              pointBackgroundColor: colors.surface,
              pointBorderColor: colors.brandStrong,
              pointBorderWidth: 2
            }
          ]
        },
        options
      });
    }
  });

  let viewTransitionSequence = 0;

  const Navigation = Object.freeze({
    switchView(viewName, { scroll = true, immediate = false } = {}) {
      if (AppState.currentUser && !AccessControl.canAccessView(viewName)) {
        const fallbackView = AccessControl.getDefaultView();
        if (viewName !== fallbackView) return Navigation.switchView(fallbackView, { scroll, immediate });
        return;
      }

      const view = Dom.views.find(item => item.id === viewName);
      if (!view) return;

      const alreadyActive = AppState.activeView === viewName && !view.hidden;
      if (alreadyActive) {
        Navigation.closeMobileMenu();
        if (viewName === 'gate') UI.keepScannerReady();
        return;
      }

      AppState.activeView = viewName;
      Dom.navItems.forEach(button => {
        const active = button.dataset.view === viewName;
        button.classList.toggle('sidebar__item--active', active);
        if (active) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      });

      const updateHeaderAndContent = () => {
        Dom.views.forEach(item => {
          const active = item === view;
          item.hidden = !active;
          item.classList.toggle('view--active', active);
          if (!active) item.classList.remove('view--entering', 'view--leaving');
        });

        Dom.setText(Dom.refs.viewTitle, view.dataset.title || 'Controle Fiscal');
        Dom.setText(Dom.refs.viewEyebrow, view.dataset.eyebrow || 'CONTROLE FISCAL');
        Navigation.closeMobileMenu();

        if (!MotionController.prefersReducedMotion() && !immediate) {
          view.classList.add('view--entering');
          window.setTimeout(() => view.classList.remove('view--entering'), 390);
        }

        if (viewName === 'gate') UI.keepScannerReady();
        if (viewName === 'purchases') window.requestAnimationFrame(() => Renderer.renderPurchases());
        if (viewName === 'analytics') window.requestAnimationFrame(() => window.requestAnimationFrame(Renderer.renderAnalytics));
        if (viewName === 'dashboard') window.requestAnimationFrame(() => window.requestAnimationFrame(Renderer.renderDashboardCharts));
        if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
      };

      const currentView = Dom.views.find(item => !item.hidden && item !== view) || null;
      const shouldAnimate = Boolean(
        currentView &&
        !immediate &&
        !MotionController.prefersReducedMotion() &&
        !Dom.refs.appShell?.classList.contains('app--mounting')
      );

      const token = ++viewTransitionSequence;
      if (!shouldAnimate) {
        updateHeaderAndContent();
        return;
      }

      currentView.classList.remove('view--entering');
      currentView.classList.add('view--leaving');
      window.setTimeout(() => {
        if (token !== viewTransitionSequence) return;
        currentView.classList.remove('view--leaving');
        updateHeaderAndContent();
      }, 145);
    },

    isMobileLayout() {
      return !window.matchMedia('(min-width: 80rem)').matches;
    },

    syncSidebarAccessibility() {
      const mobile = Navigation.isMobileLayout();
      const open = Dom.refs.sidebar.classList.contains('sidebar--open');
      const unavailable = mobile && !open;
      Dom.refs.sidebar.inert = unavailable;
      if (unavailable) Dom.refs.sidebar.setAttribute('aria-hidden', 'true');
      else Dom.refs.sidebar.removeAttribute('aria-hidden');
      if (!mobile) Dom.refs.sidebarBackdrop.hidden = true;
    },

    openMobileMenu() {
      Dom.refs.sidebar.classList.add('sidebar--open');
      document.documentElement.classList.add('mobile-menu-open');
      Dom.refs.sidebarBackdrop.hidden = false;
      Dom.refs.mobileMenuButton.setAttribute('aria-expanded', 'true');
      Navigation.syncSidebarAccessibility();
      window.requestAnimationFrame(() => Dom.navItems.find(item => !item.hidden)?.focus());
    },

    closeMobileMenu() {
      const focusWasInside = Dom.refs.sidebar.contains(document.activeElement);
      Dom.refs.sidebar.classList.remove('sidebar--open');
      document.documentElement.classList.remove('mobile-menu-open');
      Dom.refs.sidebarBackdrop.hidden = true;
      Dom.refs.mobileMenuButton.setAttribute('aria-expanded', 'false');
      Navigation.syncSidebarAccessibility();
      if (focusWasInside && Navigation.isMobileLayout()) Dom.refs.mobileMenuButton.focus();
    },

    toggleMobileMenu() {
      if (Dom.refs.sidebar.classList.contains('sidebar--open')) Navigation.closeMobileMenu();
      else Navigation.openMobileMenu();
    }
  });

  const ProcessTransition = {
    sequence: 0,

    presets: Object.freeze({
      login: Object.freeze({ icon: 'log-in', status: 'Autenticando e abrindo o sistema' }),
      restore: Object.freeze({ icon: 'refresh-cw', status: 'Atualizando e restaurando a sessão' }),
      logout: Object.freeze({ icon: 'log-out', status: 'Encerrando a sessão' }),
      expired: Object.freeze({ icon: 'shield-alert', status: 'Sessão expirada por inatividade' })
    }),

    prefersReducedMotion() {
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    },

    wait(ms) {
      return new Promise(resolve => window.setTimeout(resolve, ms));
    },

    configure(mode) {
      const preset = this.presets[mode] || this.presets.restore;
      const transition = Dom.refs.processTransition;
      if (!transition) return preset;

      transition.dataset.mode = mode;
      const mark = Dom.refs.processTransitionMark;
      if (mark?.dataset.processIcon !== preset.icon) {
        Dom.setHtml(mark, Html.icon(preset.icon));
        mark.dataset.processIcon = preset.icon;
        IconService.refresh();
      }
      Dom.setText(Dom.refs.processTransitionStatus, preset.status);
      return preset;
    },

    show(mode) {
      const transition = Dom.refs.processTransition;
      if (!transition) return 0;
      const token = ++this.sequence;
      this.configure(mode);
      transition.classList.remove('process-transition--closing', 'process-transition--complete');
      transition.classList.add('process-transition--active');
      transition.setAttribute('aria-hidden', 'false');
      document.body?.setAttribute('aria-busy', 'true');
      return token;
    },

    complete(token) {
      const transition = Dom.refs.processTransition;
      if (!transition || token !== this.sequence) return;
      transition.classList.add('process-transition--complete');
    },

    async hide(token, { removeRestoreClass = true } = {}) {
      const transition = Dom.refs.processTransition;
      if (!transition || token !== this.sequence) return;
      transition.classList.add('process-transition--closing');
      if (this.prefersReducedMotion()) await this.wait(70);
      else await MotionController.waitForElementMotion(transition, 360);
      if (token !== this.sequence) return;
      transition.classList.remove('process-transition--active', 'process-transition--closing', 'process-transition--complete');
      transition.removeAttribute('data-mode');
      transition.setAttribute('aria-hidden', 'true');
      document.body?.removeAttribute('aria-busy');
      if (removeRestoreClass) document.documentElement.classList.remove('session-restoring');
    },

    reset() {
      this.sequence += 1;
      const transition = Dom.refs.processTransition;
      transition?.classList.remove('process-transition--active', 'process-transition--closing', 'process-transition--complete');
      transition?.removeAttribute('data-mode');
      transition?.setAttribute('aria-hidden', 'true');
      document.body?.removeAttribute('aria-busy');
      document.documentElement.classList.remove('session-restoring');
    },

    async runLogin(onSwitch) {
      if (this.prefersReducedMotion()) {
        await onSwitch();
        return;
      }
      const token = this.show('login');
      await MotionController.nextPaint(1);
      if (token !== this.sequence) return;
      await onSwitch();
      if (token !== this.sequence) return;
      this.complete(token);
      await MotionController.nextPaint(1);
      if (token !== this.sequence) return;
      await this.hide(token);
    },

    async runRestore(onSwitch) {
      const reduced = this.prefersReducedMotion();
      const token = this.show('restore');
      if (!reduced) await MotionController.nextPaint(1);
      if (token !== this.sequence) return;
      await onSwitch();
      if (token !== this.sequence) return;
      this.complete(token);
      if (!reduced) await MotionController.nextPaint(1);
      if (token !== this.sequence) return;
      await this.hide(token);
    },

    async runLogout(onSwitch, { expired = false } = {}) {
      if (this.prefersReducedMotion()) {
        await onSwitch();
        return;
      }
      const token = this.show(expired ? 'expired' : 'logout');
      await MotionController.nextPaint(1);
      if (token !== this.sequence) return;
      await onSwitch();
      if (token !== this.sequence) return;
      this.complete(token);
      await MotionController.nextPaint(1);
      if (token !== this.sequence) return;
      await this.hide(token);
    }
  };

  const AuthController = Object.freeze({
    populateUsers() {
      const unitSelect = Dom.refs.loginUnit;
      const profileSelect = Dom.refs.loginProfile;
      if (!unitSelect || !profileSelect) return;

      unitSelect.replaceChildren(new Option('Selecione a unidade', ''));
      Object.values(UNITS).forEach(unit => unitSelect.add(new Option(unit.name, unit.id)));
      profileSelect.replaceChildren(new Option('Selecione primeiro a unidade', ''));
      profileSelect.disabled = true;
      if (Dom.refs.loginUser) Dom.refs.loginUser.value = '';
      AuthController.updateLoginContext();
    },

    populateProfilesForUnit(unitId) {
      const profileSelect = Dom.refs.loginProfile;
      if (!profileSelect) return;
      profileSelect.replaceChildren();

      if (!unitId || !UNITS[unitId]) {
        profileSelect.add(new Option('Selecione primeiro a unidade', ''));
        profileSelect.disabled = true;
        if (Dom.refs.loginUser) Dom.refs.loginUser.value = '';
        AuthController.updateLoginContext();
        return;
      }

      profileSelect.add(new Option('Selecione o perfil', ''));
      const availableProfiles = [...new Set(USERS.filter(user => user.unitId === unitId).map(user => user.profile))];
      availableProfiles.forEach(profileId => {
        const profile = ACCESS_PROFILES[profileId];
        if (profile) profileSelect.add(new Option(profile.label, profileId));
      });
      profileSelect.disabled = false;
      profileSelect.value = '';
      if (Dom.refs.loginUser) Dom.refs.loginUser.value = '';
      AuthController.updateLoginContext();
    },

    syncLoginUser() {
      const unitId = Dom.refs.loginUnit?.value || '';
      const profileId = Dom.refs.loginProfile?.value || '';
      const user = USERS.find(item => item.unitId === unitId && item.profile === profileId) || null;
      if (Dom.refs.loginUser) Dom.refs.loginUser.value = user?.username || '';
      AuthController.updateLoginContext();
      return user;
    },

    updateLoginContext() {
      if (!Dom.refs.loginContext) return;
      const unitId = Dom.refs.loginUnit?.value || '';
      const profileId = Dom.refs.loginProfile?.value || '';
      const unit = UNITS[unitId] || null;
      const profile = ACCESS_PROFILES[profileId] || null;

      if (!unit) {
        Dom.setHtml(
          Dom.refs.loginContext,
          `${Html.icon('map-pin')}<span class="login-card__context-copy"><strong>Defina o contexto de acesso</strong><small>Escolha a unidade para carregar os perfis disponíveis e iniciar a sessão no ambiente correto.</small></span>`
        );
        return;
      }
      if (!profile) {
        Dom.setHtml(
          Dom.refs.loginContext,
          `${Html.icon('building-2')}<span class="login-card__context-copy"><strong>${Html.escape(unit.name)}</strong><small>Unidade selecionada · escolha o perfil de acesso para continuar.</small></span>`
        );
        return;
      }
      Dom.setHtml(
        Dom.refs.loginContext,
        `${Html.icon('shield-check')}<span class="login-card__context-copy"><strong>${Html.escape(profile.label)}</strong><small>${Html.escape(unit.name)} · contexto de acesso definido para esta sessão.</small></span>`
      );
    },

    async completeLogin(user, { restore = false, lastActivityAt = Date.now() } = {}) {
      MotionController.prepareApp();
      Dom.refs.appShell.hidden = false;
      Dom.refs.loginScreen.hidden = true;
      document.getElementById('loginBackgroundVideo')?.pause();
      Dom.refs.loginScreen.classList.remove('auth--leaving');
      document.documentElement.classList.remove('login-booting', 'login-ready', 'login-initial');
      UnitScopeController.populate();
      SessionHeartbeat.start({ lastActivityAt: restore ? lastActivityAt : Date.now() });

      AppState.deferChartRendering = true;
      Renderer.renderAll();
      Navigation.switchView(AppState.activeView, { scroll: false, immediate: true });
      IconService.refresh(document);

      await MotionController.nextPaint(2);
      AppState.deferChartRendering = false;
      if (AppState.activeView === 'dashboard') Renderer.renderDashboardCharts();
      await MotionController.nextPaint(1);
      await MotionController.revealApp();

      if (user.profile === 'compras') {
        const pending = Domain.getUnitInvoices().filter(item => item.status === 'divergence' && Domain.getActiveOccurrence(item)).length;
        if (pending) window.setTimeout(() => UI.toast('warning', 'Ocorrências aguardando Compras', `${pending} ocorrência(s) precisam de tratativa com fornecedor.`), 280);
      }
      if (AppState.activeView !== 'gate') window.setTimeout(() => Dom.refs.mainContent.focus({ preventScroll: true }), 180);
    },

    runEntryTransition(user, options = {}) {
      const restore = Boolean(options.restore);
      const openApp = () => AuthController.completeLogin(user, options);
      if (restore) {
        void ProcessTransition.runRestore(openApp);
        return;
      }
      void ProcessTransition.runLogin(openApp);
    },

    login(formEvent) {
      formEvent.preventDefault();
      const unitId = Dom.refs.loginUnit.value;
      const profileId = Dom.refs.loginProfile.value;
      const password = Dom.refs.loginPassword.value;

      if (!unitId) {
        Dom.refs.loginError.hidden = false;
        Dom.setText(Dom.refs.loginError, 'Selecione a unidade para continuar.');
        Dom.refs.loginUnit.focus();
        return;
      }
      if (!profileId) {
        Dom.refs.loginError.hidden = false;
        Dom.setText(Dom.refs.loginError, 'Selecione o perfil de acesso.');
        Dom.refs.loginProfile.focus();
        return;
      }

      const user = AuthController.syncLoginUser();
      if (!user || user.password !== password) {
        Dom.refs.loginError.hidden = false;
        Dom.setText(Dom.refs.loginError, 'Senha inválida para o perfil e unidade selecionados.');
        Dom.refs.loginPassword.select();
        return;
      }

      Dom.refs.loginError.hidden = true;
      AuthController.enter(user, { restore: false });
    },

    enter(user, { restore = false, lastActivityAt = Date.now() } = {}) {
      AppState.data.settings.theme = 'light';
      UI.applyTheme('light');
      AppState.currentUser = user;
      AppState.activeView = AccessControl.getDefaultView(user);
      AppState.viewUnitId = user.unitId;
      Dom.refs.loginPassword.value = '';
      AuthController.runEntryTransition(user, { restore, lastActivityAt });
    },

    restore() {
      const storedSession = AuthSessionStore.read();
      if (!storedSession) {
        AuthController.showLogin();
        return;
      }

      const user = USERS.find(item => item.username === storedSession.username);
      const idleFor = Date.now() - storedSession.lastActivityAt;
      if (!user || idleFor < 0 || idleFor >= CONFIG.idleTimeoutMs) {
        AuthSessionStore.clear();
        AuthController.showLogin(user ? 'Sessão encerrada após 30 minutos sem atividade.' : 'A sessão anterior não pôde ser restaurada.');
        return;
      }

      AuthController.enter(user, { restore: true, lastActivityAt: Date.now() });
    },

    async showLogin(message = '', { clearStoredSession = false, preserveTransition = false } = {}) {
      SessionHeartbeat.stop({ clearStoredSession });
      AppState.currentUser = null;
      AppState.deferChartRendering = false;
      AppState.viewUnitId = 'sjrp';
      Dom.refs.appShell.classList.remove('app--entering', 'app--exiting', 'app--mounting', 'app--revealing');
      Dom.refs.appShell.hidden = true;
      document.documentElement.classList.remove('login-ready');
      document.documentElement.classList.add('login-booting');
      Dom.refs.loginScreen.hidden = false;
      Dom.refs.loginScreen.classList.remove('auth--leaving');
      Dom.refs.loginForm.reset();
      if (Dom.refs.loginUnit) Dom.refs.loginUnit.value = '';
      if (Dom.refs.loginProfile) {
        Dom.refs.loginProfile.replaceChildren(new Option('Selecione primeiro a unidade', ''));
        Dom.refs.loginProfile.disabled = true;
      }
      Dom.refs.loginUser.value = '';
      Dom.refs.loginPassword.value = '';
      Dom.refs.loginPassword.type = 'password';
      Dom.refs.togglePassword.setAttribute('aria-label', 'Mostrar senha');
      Dom.refs.togglePassword.setAttribute('title', 'Mostrar senha');
      Dom.refs.loginError.hidden = !message;
      Dom.setText(Dom.refs.loginError, message);
      AuthController.updateLoginContext();
      IconService.refresh(document);
      if (!preserveTransition) ProcessTransition.reset();
      await MotionController.revealLogin();
      Dom.refs.loginUnit?.focus();
    },

    expireSession(message) {
      UserMenu.close();
      SessionHeartbeat.stop({ clearStoredSession: true });
      const returnToLogin = () => AuthController.showLogin(message || 'Sua sessão foi encerrada.', { preserveTransition: true });
      if (Dom.refs.appShell.hidden) {
        AuthController.showLogin(message || 'Sua sessão foi encerrada.', { clearStoredSession: false });
        return;
      }
      void ProcessTransition.runLogout(returnToLogin, { expired: true });
    },

    logout() {
      UserMenu.close();
      SessionHeartbeat.stop({ clearStoredSession: true });
      if (Dom.refs.appShell.hidden) {
        AuthController.showLogin('', { clearStoredSession: false });
        return;
      }
      const returnToLogin = () => AuthController.showLogin('', { preserveTransition: true });
      void ProcessTransition.runLogout(returnToLogin, { expired: false });
    },

    togglePassword() {
      const showing = Dom.refs.loginPassword.type === 'text';
      Dom.refs.loginPassword.type = showing ? 'password' : 'text';
      const label = showing ? 'Mostrar senha' : 'Ocultar senha';
      Dom.refs.togglePassword.setAttribute('aria-label', label);
      Dom.refs.togglePassword.setAttribute('title', label);
    }
  });

  const UserMenu = Object.freeze({
    toggle() {
      const willOpen = Dom.refs.userMenu.hidden;
      Dom.refs.userMenu.hidden = !willOpen;
      Dom.refs.userMenuButton.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) Dom.refs.userMenu.querySelector('[role="menuitem"]')?.focus();
    },

    close() {
      Dom.refs.userMenu.hidden = true;
      Dom.refs.userMenuButton.setAttribute('aria-expanded', 'false');
    }
  });

  const InvoiceOperations = Object.freeze({
    processScan() {
      if (!AppState.currentUser) return;
      if (!AccessControl.require('gate_operate', 'Seu perfil não possui permissão para registrar ou concluir NF-e na Portaria.')) return;
      if (!AccessControl.requireOwnUnit()) return;
      const parsed = NfeService.parse(Dom.refs.scanInput.value);

      if (!parsed.valid) {
        const message = parsed.errors[0] || 'A leitura não passou na validação da NF-e.';
        UI.setScanFeedback('error', 'Leitura inválida', message);
        UI.toast('error', 'NF-e não validada', message);
        UI.keepScannerReady({ select: true });
        return;
      }

      const existing = AppState.data.invoices.find(invoice => invoice.accessKey === parsed.key);
      const now = new Date().toISOString();

      if (existing) {
        InvoiceOperations.handleExistingScan(existing, now);
      } else {
        const driver = DriverDirectory.validateCurrent();
        if (!driver) return;
        InvoiceOperations.createEntry(parsed, now, driver);
      }

      Dom.refs.scanInput.value = '';
      Renderer.renderAll();
      UI.keepScannerReady();
    },

    createEntry(parsed, timestamp, transport) {
      const unit = Domain.getCurrentUnit();
      const savedDriver = DriverDirectory.saveCurrent() || transport;
      const invoice = DataFactory.normalizeInvoice({
        id: Utils.createId(),
        accessKey: parsed.key,
        number: parsed.number,
        series: parsed.series,
        cnpj: parsed.cnpj,
        supplierName: Domain.getConfiguredSupplierName(parsed.cnpj),
        ufCode: parsed.ufCode,
        uf: parsed.uf,
        model: parsed.model,
        issuePeriod: parsed.issuePeriod,
        emissionType: parsed.emissionType,
        driverName: savedDriver?.name || transport?.name || '',
        driverDocument: savedDriver?.document || transport?.document || '',
        vehicle: savedDriver?.vehicle || transport?.vehicle || '',
        unitId: unit.id,
        unitName: unit.name,
        status: 'entry_registered',
        entryAt: timestamp,
        entryBy: AppState.currentUser.username,
        legacy: false
      });

      AppState.data.invoices.unshift(invoice);
      Domain.addAuditEvent(invoice, 'entry', 'Entrada registrada na Portaria', null, 'entry_registered', 'Chave NF-e validada e registrada pela primeira leitura.', timestamp);
      Persistence.save();
      UI.setScanFeedback('warning', `NF ${Format.invoiceNumber(invoice.number)} registrada`, 'Entrada criada. A NF-e está aguardando o recebimento físico no Almoxarifado.');
      UI.renderLastAction(invoice, 'Entrada registrada');
      UI.toast('success', 'Entrada registrada', `NF ${Format.invoiceNumber(invoice.number)} incluída na fila do Almoxarifado.`);
    },

    handleExistingScan(invoice, timestamp) {
      if (invoice.unitId !== AppState.currentUser.unitId) {
        UI.setScanFeedback('error', 'NF-e vinculada a outra unidade', `Esta chave já está registrada para ${invoice.unitName}.`);
        UI.toast('error', 'Unidade divergente', 'A chave pertence a um registro de outra unidade.');
        return;
      }

      if (invoice.status === 'awaiting_double_check') {
        InvoiceOperations.completeDoubleCheck(invoice, timestamp);
        return;
      }

      if (invoice.status === 'return_awaiting_double_check') {
        InvoiceOperations.completeReturnDoubleCheck(invoice, timestamp);
        return;
      }

      if (invoice.status === 'completed') {
        UI.setScanFeedback('success', `NF ${Format.invoiceNumber(invoice.number)} já concluída`, `O segundo check foi realizado em ${DateUtils.formatDateTime(invoice.completedAt)}.`);
        UI.renderLastAction(invoice, 'Leitura repetida');
        UI.toast('warning', 'NF-e já finalizada', 'Nenhum novo registro foi criado.');
        return;
      }

      if (invoice.status === 'divergence') {
        UI.setScanFeedback('error', `NF ${Format.invoiceNumber(invoice.number)} possui divergência`, 'Resolva a ocorrência registrada antes de continuar o fluxo operacional.');
        UI.renderLastAction(invoice, 'Leitura bloqueada');
        UI.toast('error', 'Ocorrência em aberto', 'A NF-e está bloqueada por divergência operacional.');
        return;
      }

      if (invoice.status === 'returned') {
        UI.setScanFeedback('success', `NF ${Format.invoiceNumber(invoice.number)} com devolução concluída`, `O segundo check da devolução foi realizado em ${DateUtils.formatDateTime(invoice.returnedAt)}.`);
        UI.renderLastAction(invoice, 'Devolução já concluída');
        UI.toast('warning', 'Devolução já finalizada', 'Nenhum novo evento foi criado para esta NF-e.');
        return;
      }

      const statusLabel = STATUS[invoice.status]?.label || 'Em processamento';
      UI.setScanFeedback('warning', `NF ${Format.invoiceNumber(invoice.number)} ainda não liberada`, `${statusLabel}. O segundo check somente é permitido após a confirmação do Almoxarifado.`);
      UI.renderLastAction(invoice, 'Leitura de conferência');
      UI.toast('warning', 'Segundo check ainda indisponível', 'A NF-e ainda não teve a entrada confirmada pelo Almoxarifado.');
    },

    completeDoubleCheck(invoice, timestamp) {
      const previousStatus = invoice.status;
      invoice.status = 'completed';
      invoice.doubleCheckAt = timestamp;
      invoice.doubleCheckBy = AppState.currentUser.username;
      invoice.completedAt = timestamp;
      Domain.addAuditEvent(invoice, 'double_check', 'Segundo check realizado', previousStatus, 'completed', 'Segunda leitura confirmada na Portaria após recebimento do Almoxarifado.', timestamp);
      Persistence.save();
      UI.setScanFeedback('success', `NF ${Format.invoiceNumber(invoice.number)} concluída`, 'Segundo check confirmado. O ciclo da entrada foi finalizado e permanece rastreável.');
      UI.renderLastAction(invoice, 'Segundo check concluído');
      UI.toast('success', 'Segundo check confirmado', `NF ${Format.invoiceNumber(invoice.number)} concluída com sucesso.`);
    },

    completeReturnDoubleCheck(invoice, timestamp) {
      const previousStatus = invoice.status;
      invoice.status = 'returned';
      invoice.doubleCheckAt = timestamp;
      invoice.doubleCheckBy = AppState.currentUser.username;
      invoice.returnedAt = timestamp;
      invoice.returnedBy = AppState.currentUser.username;
      Domain.addAuditEvent(invoice, 'return_double_check', 'Devolução validada no segundo check', previousStatus, 'returned', 'Leitura final da chave NF-e confirmada na Portaria após rejeição de Compras.', timestamp);
      Persistence.save();
      UI.setScanFeedback('success', `NF ${Format.invoiceNumber(invoice.number)} devolvida`, 'Segundo check confirmado. A devolução foi encerrada e permanece rastreável.');
      UI.renderLastAction(invoice, 'Segundo check da devolução concluído');
      UI.toast('success', 'Devolução concluída', `NF ${Format.invoiceNumber(invoice.number)} teve a validação final registrada.`);
    },

    startReceiving(invoiceId) {
      if (!AccessControl.require('warehouse_operate', 'Somente o perfil Almoxarifado pode iniciar recebimentos.')) return;
      const invoice = Domain.findInvoice(invoiceId);
      if (!invoice || !AccessControl.requireInvoiceUnit(invoice) || invoice.status !== 'entry_registered') return;
      const previousStatus = invoice.status;
      const now = new Date().toISOString();
      invoice.status = 'receiving';
      invoice.receivingStartedAt = now;
      invoice.receivingStartedBy = AppState.currentUser.username;
      Domain.addAuditEvent(invoice, 'receiving_start', 'Recebimento iniciado', previousStatus, 'receiving', 'Almoxarifado iniciou a conferência física.', now);
      Persistence.save();
      Renderer.renderAll();
      DetailController.refresh(invoiceId);
      UI.toast('success', 'Recebimento iniciado', `NF ${Format.invoiceNumber(invoice.number)} está em conferência.`);
    },

    confirmReceiving(invoiceId) {
      if (!AccessControl.require('warehouse_operate', 'Somente o perfil Almoxarifado pode confirmar recebimentos.')) return;
      const invoice = Domain.findInvoice(invoiceId);
      if (!invoice || !AccessControl.requireInvoiceUnit(invoice) || !['entry_registered', 'receiving'].includes(invoice.status)) return;
      const previousStatus = invoice.status;
      const now = new Date().toISOString();

      if (!invoice.receivingStartedAt) {
        invoice.receivingStartedAt = now;
        invoice.receivingStartedBy = AppState.currentUser.username;
      }

      invoice.receivedAt = now;
      invoice.receivedBy = AppState.currentUser.username;
      invoice.status = 'awaiting_double_check';
      Domain.addAuditEvent(invoice, 'receiving_confirm', 'Recebimento confirmado', previousStatus, 'awaiting_double_check', 'Material conferido pelo Almoxarifado e liberado para o segundo check na Portaria.', now);
      Persistence.save();
      Renderer.renderAll();
      DetailController.refresh(invoiceId);
      UI.toast('success', 'Recebimento confirmado', `NF ${Format.invoiceNumber(invoice.number)} agora aguarda o segundo check da Portaria.`);
    },

    addOccurrence(invoiceId) {
      if (!AccessControl.require('warehouse_operate', 'Somente o perfil Almoxarifado pode registrar ocorrências.')) return;
      const invoice = Domain.findInvoice(invoiceId);
      if (!invoice || !AccessControl.requireInvoiceUnit(invoice)) return;
      const typeField = document.getElementById('occurrenceType');
      const descriptionField = document.getElementById('occurrenceDescription');
      if (!invoice || !typeField || !descriptionField) return;

      const type = typeField.value;
      const description = descriptionField.value.trim();
      if (!description) {
        UI.toast('warning', 'Descreva a ocorrência', 'Informe um breve motivo para manter a rastreabilidade do registro.');
        descriptionField.focus();
        return;
      }

      const previousStatus = invoice.status;
      if (invoice.status !== 'divergence') invoice.statusBeforeOccurrence = invoice.status;
      invoice.status = 'divergence';

      const occurrence = {
        id: Utils.createId(),
        type,
        typeLabel: Domain.getOccurrenceTypeLabel(type),
        description,
        createdAt: new Date().toISOString(),
        createdBy: AppState.currentUser.username,
        resolvedAt: null,
        resolvedBy: null
      };

      invoice.occurrences.push(occurrence);
      Domain.addAuditEvent(invoice, 'occurrence', `Ocorrência: ${occurrence.typeLabel || 'Outro'}`, previousStatus, 'divergence', description, occurrence.createdAt);
      Persistence.save();
      Renderer.renderAll();
      DetailController.open(invoiceId);
      UI.toast('warning', 'Compras acionado', 'A ocorrência foi registrada e enviada para a fila de tratativas de Compras.');
    },

    resolveOccurrence(invoiceId) {
      const invoice = Domain.findInvoice(invoiceId);
      if (!invoice || invoice.status !== 'divergence') return;
      const activeOccurrence = [...invoice.occurrences].reverse().find(item => !item.resolvedAt);
      if (!activeOccurrence) return;

      const previousStatus = invoice.status;
      const restoredStatus = STATUS[invoice.statusBeforeOccurrence] ? invoice.statusBeforeOccurrence : 'entry_registered';
      const now = new Date().toISOString();

      activeOccurrence.resolvedAt = now;
      activeOccurrence.resolvedBy = AppState.currentUser.username;
      invoice.status = restoredStatus;
      invoice.statusBeforeOccurrence = null;
      Domain.addAuditEvent(invoice, 'occurrence_resolved', 'Ocorrência resolvida', previousStatus, restoredStatus, `Fluxo retomado em: ${STATUS[restoredStatus].label}.`, now);
      Persistence.save();
      Renderer.renderAll();
      DetailController.open(invoiceId);
      UI.toast('success', 'Ocorrência resolvida', `A NF-e retornou para ${STATUS[restoredStatus].label.toLowerCase()}.`);
    },

    markReturned(invoiceId) {
      const invoice = Domain.findInvoice(invoiceId);
      if (!invoice) return;
      UI.toast('warning', 'Devolução depende de Compras', 'Registre uma ocorrência. A devolução definitiva somente pode ser decidida pelo perfil Compras após a tratativa com o fornecedor.');
    },

    resetScanner() {
      Dom.refs.scanInput.value = '';
      UI.setScanFeedback('idle', 'Aguardando leitura', 'Primeira leitura registra a entrada. Após o recebimento, uma nova leitura realiza o segundo check e conclui o fluxo.');
      UI.keepScannerReady();
    }
  });

  const PurchasingController = Object.freeze({
    getTreatmentText() {
      return document.getElementById('purchaseTreatment')?.value.trim() || '';
    },

    resolve(invoiceId) {
      if (!AccessControl.require('purchase_treat', 'Somente o perfil Compras pode concluir tratativas e liberar ocorrências.')) return;
      const invoice = Domain.findInvoice(invoiceId);
      if (!invoice || !AccessControl.requireInvoiceUnit(invoice)) return;
      const occurrence = Domain.getActiveOccurrence(invoice);
      const treatment = this.getTreatmentText();
      if (!invoice || invoice.status !== 'divergence' || !occurrence) return;
      if (!treatment) {
        UI.toast('warning', 'Informe a tratativa', 'Descreva a solução acordada com o fornecedor antes de liberar a ocorrência.');
        document.getElementById('purchaseTreatment')?.focus();
        return;
      }

      const previousStatus = invoice.status;
      const restoredStatus = STATUS[invoice.statusBeforeOccurrence] ? invoice.statusBeforeOccurrence : 'receiving';
      const now = new Date().toISOString();
      occurrence.purchaseTreatment = treatment;
      occurrence.purchaseDecision = 'resolved';
      occurrence.purchaseHandledAt = now;
      occurrence.purchaseHandledBy = AppState.currentUser.username;
      occurrence.resolvedAt = now;
      occurrence.resolvedBy = AppState.currentUser.username;
      invoice.status = restoredStatus;
      invoice.statusBeforeOccurrence = null;
      Domain.addAuditEvent(invoice, 'purchase_resolution', 'Tratativa de Compras concluída', previousStatus, restoredStatus, treatment, now);
      Persistence.save();
      Renderer.renderAll();
      DetailController.open(invoiceId);
      UI.toast('success', 'Ocorrência liberada', `A NF-e retornou ao Almoxarifado em ${STATUS[restoredStatus].label.toLowerCase()}.`);
    },

    reject(invoiceId) {
      if (!AccessControl.require('purchase_treat', 'Somente o perfil Compras pode rejeitar a NF-e após uma tratativa comercial.')) return;
      const invoice = Domain.findInvoice(invoiceId);
      if (!invoice || !AccessControl.requireInvoiceUnit(invoice)) return;
      const occurrence = Domain.getActiveOccurrence(invoice);
      const treatment = this.getTreatmentText();
      if (!invoice || invoice.status !== 'divergence' || !occurrence) return;
      if (!treatment) {
        UI.toast('warning', 'Informe a justificativa', 'Descreva por que não há solução e a mercadoria deve ser devolvida.');
        document.getElementById('purchaseTreatment')?.focus();
        return;
      }

      ConfirmController.open(
        'Rejeitar NF-e e enviar para devolução?',
        'A ocorrência será encerrada por Compras e a NF-e ficará aguardando o segundo check da chave na Portaria para concluir a devolução.',
        'Rejeitar e aguardar segundo check',
        () => PurchasingController.confirmReject(invoiceId, treatment)
      );
    },

    confirmReject(invoiceId, treatment) {
      if (!AccessControl.require('purchase_treat', 'Somente o perfil Compras pode concluir a rejeição.')) return;
      const invoice = Domain.findInvoice(invoiceId);
      if (!invoice || !AccessControl.requireInvoiceUnit(invoice)) return;
      const occurrence = Domain.getActiveOccurrence(invoice);
      if (!invoice || invoice.status !== 'divergence' || !occurrence) return;
      const now = new Date().toISOString();
      const previousStatus = invoice.status;
      occurrence.purchaseTreatment = treatment;
      occurrence.purchaseDecision = 'rejected';
      occurrence.purchaseHandledAt = now;
      occurrence.purchaseHandledBy = AppState.currentUser.username;
      occurrence.resolvedAt = now;
      occurrence.resolvedBy = AppState.currentUser.username;
      invoice.status = 'return_awaiting_double_check';
      invoice.returnApprovedAt = now;
      invoice.returnApprovedBy = AppState.currentUser.username;
      invoice.returnedAt = null;
      invoice.returnedBy = null;
      invoice.returnReason = treatment;
      invoice.returnOccurrenceType = occurrence.type;
      invoice.statusBeforeOccurrence = null;
      Domain.addAuditEvent(invoice, 'purchase_rejection', 'NF-e rejeitada por Compras', previousStatus, 'return_awaiting_double_check', `${treatment} · Aguardando segundo check da chave NF-e na Portaria.`, now);
      Persistence.save();
      Renderer.renderAll();
      DetailController.open(invoiceId);
      UI.toast('warning', 'NF-e rejeitada', 'Compras encerrou a tratativa. A devolução só será concluída após o segundo check da chave na Portaria.');
    }
  });

  const DetailController = Object.freeze({
    open(invoiceId) {
      const invoice = Domain.findInvoice(invoiceId);
      if (!invoice) return;

      AppState.detailInvoiceId = invoiceId;
      Dom.setText(Dom.refs.detailTitle, `NF ${Format.invoiceNumber(invoice.number)}`);
      Dom.setText(Dom.refs.detailSubtitle, invoice.accessKey ? `Série ${Format.series(invoice.series)} · ${invoice.unitName}` : `Registro legado · ${invoice.unitName}`);
      Dom.setHtml(Dom.refs.detailBody, Templates.detailBody(invoice));
      Dom.setHtml(Dom.refs.detailFooter, Templates.detailFooter(invoice));
      DialogService.open(Dom.refs.detailBackdrop, Dom.refs.closeDetail);
    },

    close() {
      DialogService.close(Dom.refs.detailBackdrop);
      AppState.detailInvoiceId = null;
    },

    refresh(invoiceId) {
      if (Dom.refs.detailBackdrop.open && AppState.detailInvoiceId === invoiceId) DetailController.open(invoiceId);
    }
  });

  const DrilldownController = Object.freeze({
    open(type) {
      const invoices = Domain.getUnitInvoices();
      const metrics = Domain.calculateMetrics(invoices);
      const firstCheckHistory = invoices
        .filter(invoice => invoice.entryAt)
        .sort((first, second) => new Date(second.entryAt) - new Date(first.entryAt));
      const secondCheckHistory = invoices
        .filter(invoice => invoice.doubleCheckAt || invoice.completedAt || invoice.returnedAt)
        .sort((first, second) => new Date(second.doubleCheckAt || second.completedAt || second.returnedAt) - new Date(first.doubleCheckAt || first.completedAt || first.returnedAt));

      const analyticsPeriod = Number(AppState.analyticsPeriod) || 7;
      const analyticsInvoices = Domain.getInvoicesInLastDays(invoices, analyticsPeriod)
        .sort((first, second) => new Date(second.entryAt) - new Date(first.entryAt));
      const analyticsMetrics = Domain.calculateMetrics(analyticsInvoices);
      const analyticsCompleted = analyticsInvoices
        .filter(invoice => invoice.status === 'completed')
        .sort((first, second) => new Date(second.completedAt || second.doubleCheckAt || second.entryAt) - new Date(first.completedAt || first.doubleCheckAt || first.entryAt));
      const analyticsReceived = analyticsInvoices
        .filter(invoice => invoice.receivedAt)
        .sort((first, second) => new Date(second.receivedAt) - new Date(first.receivedAt));
      const analyticsCycle = analyticsInvoices
        .filter(invoice => invoice.completedAt)
        .sort((first, second) => new Date(second.completedAt) - new Date(first.completedAt));
      const slaMinutes = Domain.getSlaMinutes(AppState.viewUnitId);
      const analyticsWithinSla = analyticsReceived.filter(invoice => (new Date(invoice.receivedAt) - new Date(invoice.entryAt)) <= slaMinutes * 60000);
      const analyticsCompletionRate = analyticsInvoices.length ? Math.round((analyticsCompleted.length / analyticsInvoices.length) * 100) : 0;
      const analyticsSlaRate = analyticsReceived.length ? Math.round((analyticsWithinSla.length / analyticsReceived.length) * 100) : null;
      const periodLabel = `${analyticsPeriod} ${analyticsPeriod === 1 ? 'dia' : 'dias'}`;

      const mapping = {
        'first-check-total': { title: 'Primeiro check realizado', subtitle: 'Histórico acumulado de NF-e com validação inicial registrada na Portaria.', items: firstCheckHistory, historyType: 'entry' },
        'first-check-history': { title: 'Histórico do primeiro check', subtitle: 'O contador reinicia diariamente; este histórico preserva todas as validações de entrada da unidade, da mais recente para a mais antiga.', items: firstCheckHistory, historyType: 'entry' },
        'awaiting-receiving': { title: 'Na fila do Almoxarifado', subtitle: 'Primeiro check concluído; a NF-e ainda aguarda o Almoxarifado iniciar a conferência.', items: [...metrics.awaitingWarehouse].sort((first, second) => new Date(second.entryAt) - new Date(first.entryAt)) },
        'awaiting-double': { title: 'Aguardando segundo check', subtitle: 'Recebimento aceito ou devolução aprovada; aguardando a validação de saída na Portaria.', items: [...metrics.awaitingDouble].sort((first, second) => new Date(second.receivedAt || second.returnApprovedAt || second.entryAt) - new Date(first.receivedAt || first.returnApprovedAt || first.entryAt)) },
        'second-check-total': { title: 'Segundo check realizado', subtitle: 'Histórico acumulado de saídas validadas pela Portaria, incluindo fluxo normal e devoluções.', items: secondCheckHistory, historyType: 'exit' },
        'second-check-history': { title: 'Histórico do segundo check', subtitle: 'O contador reinicia diariamente; este histórico preserva todas as validações de saída da unidade, da mais recente para a mais antiga.', items: secondCheckHistory, historyType: 'exit' },
        'received-sample': { title: 'Amostra do tempo de recebimento', subtitle: 'Registros utilizados no cálculo do tempo médio Entrada → Almoxarifado.', items: invoices.filter(item => item.receivedAt) },
        'completed-sample': { title: 'Amostra do ciclo total', subtitle: 'Registros utilizados no cálculo Entrada → Segundo check.', items: invoices.filter(item => item.completedAt) },
        'analytics-volume': { title: `Volume no período · ${periodLabel}`, subtitle: `${analyticsInvoices.length} NF-e registradas no período selecionado.`, items: analyticsInvoices, analyticsType: 'volume' },
        'analytics-completion': { title: `Conclusão · ${periodLabel}`, subtitle: `${analyticsCompleted.length} de ${analyticsInvoices.length} NF-e concluídas no fluxo normal (${analyticsCompletionRate}%).`, items: analyticsInvoices, analyticsType: 'completion' },
        'analytics-sla': { title: `Prazo atendido · ${periodLabel}`, subtitle: analyticsSlaRate === null ? `Nenhum recebimento concluído no período para avaliar o SLA de ${slaMinutes} min.` : `${analyticsWithinSla.length} de ${analyticsReceived.length} recebimentos dentro do SLA de ${slaMinutes} min (${analyticsSlaRate}%).`, items: analyticsReceived, analyticsType: 'sla' },
        'analytics-backlog': { title: `Pendências abertas · ${periodLabel}`, subtitle: `${analyticsMetrics.openBacklog.length} NF-e registradas no período ainda não encerraram o fluxo.`, items: [...analyticsMetrics.openBacklog].sort((first, second) => new Date(second.entryAt) - new Date(first.entryAt)), analyticsType: 'backlog' },
        'analytics-receiving-average': { title: `Recebimento médio · ${periodLabel}`, subtitle: `${analyticsReceived.length} NF-e compõem a média de ${DateUtils.formatDuration(analyticsMetrics.avgReceivingMs)} entre entrada e Almoxarifado.`, items: analyticsReceived, analyticsType: 'receiving' },
        'analytics-cycle-average': { title: `Ciclo médio total · ${periodLabel}`, subtitle: `${analyticsCycle.length} NF-e compõem a média de ${DateUtils.formatDuration(analyticsMetrics.avgCycleMs)} entre entrada e segundo check.`, items: analyticsCycle, analyticsType: 'cycle' }
      };

      const config = mapping[type];
      if (!config) return;

      Dom.setText(Dom.refs.drilldownTitle, config.title);
      Dom.setText(Dom.refs.drilldownSubtitle, config.subtitle);

      const analyticsRow = (invoice, analyticsType) => {
        let detail = '';
        if (analyticsType === 'volume') {
          detail = `Entrada: ${DateUtils.formatDateTime(invoice.entryAt)}`;
        } else if (analyticsType === 'completion') {
          detail = invoice.status === 'completed'
            ? `Fluxo normal concluído em ${DateUtils.formatDateTime(invoice.completedAt || invoice.doubleCheckAt)}`
            : `Situação atual: ${STATUS[invoice.status]?.label || '—'}`;
        } else if (analyticsType === 'sla') {
          const durationMs = new Date(invoice.receivedAt) - new Date(invoice.entryAt);
          const within = durationMs <= slaMinutes * 60000;
          detail = `${DateUtils.formatDuration(durationMs)} até o Almoxarifado · ${within ? 'Dentro' : 'Fora'} do SLA de ${slaMinutes} min`;
        } else if (analyticsType === 'backlog') {
          detail = `Entrada: ${DateUtils.formatDateTime(invoice.entryAt)} · Em aberto há ${DateUtils.formatDuration(Math.max(0, Date.now() - new Date(invoice.entryAt).getTime()))}`;
        } else if (analyticsType === 'receiving') {
          const durationMs = new Date(invoice.receivedAt) - new Date(invoice.entryAt);
          detail = `Recebimento: ${DateUtils.formatDuration(durationMs)} · ${DateUtils.formatDateTime(invoice.entryAt)} → ${DateUtils.formatDateTime(invoice.receivedAt)}`;
        } else if (analyticsType === 'cycle') {
          const durationMs = new Date(invoice.completedAt) - new Date(invoice.entryAt);
          detail = `Ciclo total: ${DateUtils.formatDuration(durationMs)} · ${DateUtils.formatDateTime(invoice.entryAt)} → ${DateUtils.formatDateTime(invoice.completedAt)}`;
        }

        return `<article class="drilldown-row drilldown-row--history"><strong>NF ${Html.escape(Format.invoiceNumber(invoice.number))}</strong><span class="drilldown-row__supplier"><span>${Html.escape(Domain.getSupplierDisplay(invoice))}</span><small>${Html.escape(detail)}</small></span>${Templates.statusPill(invoice.status, invoice.legacy)}<button class="button button--ghost button--small drilldown-row__button" type="button" data-action="open-invoice" data-invoice-id="${Html.attribute(invoice.id)}">Abrir</button></article>`;
      };

      let rows = '';
      if (config.historyType) {
        rows = config.items.map(invoice => {
          const at = config.historyType === 'entry'
            ? invoice.entryAt
            : invoice.doubleCheckAt || invoice.completedAt || invoice.returnedAt;
          const by = config.historyType === 'entry'
            ? invoice.entryBy
            : invoice.doubleCheckBy || invoice.completedBy || invoice.returnedBy;
          const checkLabel = config.historyType === 'entry' ? 'Primeiro check' : 'Segundo check';
          const transport = [invoice.driverName, invoice.vehicle].filter(Boolean).join(' · ');
          return `<article class="drilldown-row drilldown-row--history"><strong>NF ${Html.escape(Format.invoiceNumber(invoice.number))}</strong><span class="drilldown-row__supplier"><span>${Html.escape(Domain.getSupplierDisplay(invoice))}</span><small>${Html.escape(checkLabel)}: ${Html.escape(DateUtils.formatDateTime(at))}${by ? ` · ${Html.escape(by)}` : ''}</small>${transport ? `<small>${Html.escape(transport)}</small>` : ''}</span>${Templates.statusPill(invoice.status, invoice.legacy)}<button class="button button--ghost button--small drilldown-row__button" type="button" data-action="open-invoice" data-invoice-id="${Html.attribute(invoice.id)}">Abrir</button></article>`;
        }).join('');
      } else if (config.analyticsType) {
        rows = config.items.slice(0, 100).map(invoice => analyticsRow(invoice, config.analyticsType)).join('');
      } else {
        rows = config.items.slice(0, 50).map(invoice => `<article class="drilldown-row"><strong>NF ${Html.escape(Format.invoiceNumber(invoice.number))}</strong><span class="drilldown-row__supplier">${Html.escape(Domain.getSupplierDisplay(invoice))}</span>${Templates.statusPill(invoice.status, invoice.legacy)}<button class="button button--ghost button--small drilldown-row__button" type="button" data-action="open-invoice" data-invoice-id="${Html.attribute(invoice.id)}">Abrir</button></article>`).join('');
      }

      const limitNote = config.analyticsType && config.items.length > 100
        ? `<p class="drilldown-limit-note">Exibindo os 100 registros mais recentes de ${config.items.length}. Use Rastreabilidade ou Relatórios para a consulta completa.</p>`
        : '';

      Dom.setHtml(Dom.refs.drilldownBody, config.items.length
        ? `${limitNote}<div class="drilldown-list">${rows}</div>`
        : Templates.emptyState('Nenhum registro', 'Não existem NF-e correspondentes a este indicador.'));

      DialogService.open(Dom.refs.drilldownModal);
    }
  });

  const FilterController = Object.freeze({
    applyGlobalSearch(forceNavigation = false) {
      const rawQuery = Dom.refs.globalSearch.value.trim();
      AppState.trace.search = rawQuery.toLocaleLowerCase('pt-BR');
      AppState.trace.page = 1;
      Dom.refs.traceSearch.value = rawQuery;

      if (AppState.trace.search || forceNavigation || AppState.activeView === 'traceability') {
        if (AppState.activeView !== 'traceability') Navigation.switchView('traceability', { scroll: false });
        else Renderer.renderTraceability();
      }
    },

    updateWarehouseSearch(value) {
      AppState.warehouseSearch = value.trim().toLocaleLowerCase('pt-BR');
      Renderer.renderWarehouse();
    },

    setWarehouseFilter(button) {
      const filter = button.dataset.warehouseFilter;
      if (!filter) return;
      AppState.warehouseFilter = filter;
      Dom.setPressed(Dom.warehouseFilterButtons, button);
      Renderer.renderWarehouse();
    },

    clearWarehouse() {
      AppState.warehouseSearch = '';
      AppState.warehouseFilter = 'open';
      Dom.refs.warehouseSearch.value = '';
      const defaultButton = Dom.warehouseFilterButtons.find(button => button.dataset.warehouseFilter === 'open');
      Dom.setPressed(Dom.warehouseFilterButtons, defaultButton);
      Renderer.renderWarehouse();
      Dom.refs.warehouseSearch.focus();
    },

    updatePurchasesSearch(value) {
      AppState.purchasesSearch = value.trim().toLocaleLowerCase('pt-BR');
      Renderer.renderPurchases();
    },

    setPurchasesFilter(button) {
      const filter = button.dataset.purchasesFilter;
      if (!filter) return;
      AppState.purchasesFilter = filter;
      Dom.setPressed(Dom.purchasesFilterButtons, button);
      Renderer.renderPurchases();
    },

    clearPurchases() {
      AppState.purchasesSearch = '';
      AppState.purchasesFilter = 'pending';
      Dom.refs.purchasesSearch.value = '';
      const defaultButton = Dom.purchasesFilterButtons.find(button => button.dataset.purchasesFilter === 'pending');
      Dom.setPressed(Dom.purchasesFilterButtons, defaultButton);
      Renderer.renderPurchases();
      Dom.refs.purchasesSearch.focus();
    },

    syncTrace() {
      AppState.trace = {
        ...AppState.trace,
        search: Dom.refs.traceSearch.value.trim().toLocaleLowerCase('pt-BR'),
        status: Dom.refs.traceStatus.value,
        dateFrom: Dom.refs.traceDateFrom.value,
        dateTo: Dom.refs.traceDateTo.value,
        sort: Dom.refs.traceSort.value,
        page: 1
      };
      Renderer.renderTraceability();
    },

    clearTrace() {
      Dom.refs.traceSearch.value = '';
      Dom.refs.traceStatus.value = 'all';
      Dom.refs.traceDateFrom.value = '';
      Dom.refs.traceDateTo.value = '';
      Dom.refs.traceSort.value = 'newest';
      AppState.trace = { search: '', status: 'all', dateFrom: '', dateTo: '', sort: 'newest', page: 1 };
      Renderer.renderTraceability();
    },

    changeTracePage(delta) {
      const totalPages = Math.max(1, Math.ceil(Domain.getFilteredTraceInvoices().length / CONFIG.pageSize));
      AppState.trace.page = Math.min(totalPages, Math.max(1, AppState.trace.page + delta));
      Renderer.renderTraceability();
      document.querySelector('#traceability .trace-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },

    setAnalyticsPeriod(button) {
      AppState.analyticsPeriod = Number(button.dataset.period) || 7;
      Dom.setPressed(Dom.analyticsPeriodButtons, button);
      Renderer.renderAnalytics();
    }
  });

  const SettingsController = Object.freeze({
    saveSla() {
      if (!AccessControl.require('sla_manage', 'Somente o perfil Almoxarifado pode alterar o prazo de recebimento.')) return;
      if (!AccessControl.requireOwnUnit()) return;
      const value = Utils.clampNumber(Dom.refs.slaMinutes.value, 5, 480, 30);
      AppState.data.settings.slaByUnit[AppState.currentUser.unitId] = value;
      if (AppState.currentUser.unitId === 'sjrp') AppState.data.settings.slaMinutes = value;
      Dom.refs.slaMinutes.value = String(value);
      Persistence.save();
      Renderer.renderAll();
      UI.toast('success', 'Prazo atualizado', `${Domain.getCurrentUnit().name}: limite de recebimento definido em ${value} minutos.`);
    },

    syncSupplierCnpjMask() {
      const input = Dom.refs.supplierCnpj;
      if (!input) return;

      const cursor = Number.isInteger(input.selectionStart) ? input.selectionStart : input.value.length;
      const digitsBeforeCursor = input.value.slice(0, cursor).replace(/\D/g, '').length;
      const formatted = Format.cnpjInput(input.value);
      if (formatted === input.value) return;

      input.value = formatted;
      if (document.activeElement !== input || !Number.isInteger(input.selectionStart)) return;

      let position = 0;
      let digitsSeen = 0;
      while (position < formatted.length && digitsSeen < digitsBeforeCursor) {
        if (/\d/.test(formatted[position])) digitsSeen += 1;
        position += 1;
      }
      input.setSelectionRange(position, position);
    },

    setSupplierImportFeedback(message = '') {
      const feedback = Dom.refs.supplierImportFeedback;
      if (!feedback) return;
      const text = String(message || '').trim();
      Dom.setText(feedback, text);
      feedback.hidden = !text;
    },

    saveSupplier() {
      if (!AccessControl.require('settings_manage', 'Somente Fiscal pode alterar fornecedores.')) return;
      const cnpj = String(Dom.refs.supplierCnpj.value || '').replace(/\D/g, '');
      const name = Dom.refs.supplierName.value.trim();

      if (!NfeService.validateCnpj(cnpj)) {
        UI.toast('warning', 'CNPJ inválido', 'Informe um CNPJ válido para cadastrar o fornecedor.');
        Dom.refs.supplierCnpj.focus();
        return;
      }

      if (!name) {
        UI.toast('warning', 'Nome obrigatório', 'Informe o nome do fornecedor.');
        Dom.refs.supplierName.focus();
        return;
      }

      const existing = AppState.data.settings.suppliers.find(item => item.cnpj === cnpj);
      if (existing) existing.name = name;
      else AppState.data.settings.suppliers.push({ cnpj, name });

      AppState.data.invoices
        .filter(invoice => invoice.cnpj === cnpj)
        .forEach(invoice => { invoice.supplierName = name; });

      Persistence.save();
      Renderer.renderAll();
      Dom.refs.supplierCnpj.value = '';
      Dom.refs.supplierName.value = '';
      UI.toast('success', existing ? 'Fornecedor atualizado' : 'Fornecedor adicionado', `${name} foi associado ao CNPJ ${Format.cnpj(cnpj)}.`);
    },

    normalizeSupplierImportHeader(value) {
      return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toUpperCase()
        .replace(/\s+/g, ' ');
    },

    normalizeSupplierImportCnpj(value) {
      const digits = String(value ?? '').replace(/\D/g, '');
      if (!digits) return '';
      return digits.length < 14 ? digits.padStart(14, '0') : digits.slice(-14);
    },

    async importSuppliers(file) {
      if (!AccessControl.require('settings_manage', 'Somente Fiscal pode importar fornecedores.')) return;
      if (!(file instanceof File)) return;

      try {
        SettingsController.setSupplierImportFeedback(`Processando ${file.name}...`);
        await new Promise(resolve => window.requestAnimationFrame(() => resolve()));
        const extension = String(file.name.split('.').pop() || '').toLowerCase();
        let rows = [];

        if (window.XLSX) {
          const buffer = await file.arrayBuffer();
          const workbook = window.XLSX.read(buffer, { type: 'array', raw: false });
          const firstSheetName = workbook.SheetNames[0];
          if (!firstSheetName) throw new Error('A planilha não possui abas para leitura.');
          rows = window.XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], { header: 1, defval: '', raw: false });
        } else if (extension === 'csv') {
          const raw = (await file.text()).replace(/^\uFEFF/, '');
          rows = raw.split(/\r?\n/).filter(line => line.trim()).map(line => line.split(/[;,]/).map(cell => cell.trim()));
        } else {
          throw new Error('O leitor de planilhas não foi carregado. Verifique a conexão com a internet e tente novamente.');
        }

        if (!rows.length) throw new Error('A planilha está vazia.');

        const header = rows[0].map(SettingsController.normalizeSupplierImportHeader);
        const cnpjIndex = header.findIndex(cell => cell === 'CNPJ');
        const nameIndex = header.findIndex(cell => cell === 'NOME DO FORNECEDOR');
        if (cnpjIndex < 0 || nameIndex < 0) {
          throw new Error('Cabeçalho inválido. A primeira linha deve conter CNPJ e NOME DO FORNECEDOR.');
        }

        const staged = new Map();
        let invalidRows = 0;
        rows.slice(1).forEach(row => {
          const cnpj = SettingsController.normalizeSupplierImportCnpj(row[cnpjIndex]);
          const name = String(row[nameIndex] ?? '').trim();
          if (!cnpj || !name || !NfeService.validateCnpj(cnpj)) {
            if (String(row[cnpjIndex] ?? '').trim() || name) invalidRows += 1;
            return;
          }
          staged.set(cnpj, name);
        });

        if (!staged.size) throw new Error('Nenhum fornecedor com CNPJ válido foi encontrado.');

        const supplierMap = new Map(AppState.data.settings.suppliers.map(item => [item.cnpj, item]));
        let added = 0;
        let updated = 0;

        staged.forEach((name, cnpj) => {
          const existing = supplierMap.get(cnpj);
          if (existing) {
            if (existing.name !== name) {
              existing.name = name;
              updated += 1;
            }
            return;
          }
          const supplier = { cnpj, name };
          AppState.data.settings.suppliers.push(supplier);
          supplierMap.set(cnpj, supplier);
          added += 1;
        });

        const importedNames = new Map([...staged.entries()]);
        AppState.data.invoices.forEach(invoice => {
          const importedName = importedNames.get(invoice.cnpj);
          if (importedName) invoice.supplierName = importedName;
        });

        Persistence.save();
        Renderer.renderAll();
        Dom.refs.supplierFile.value = '';
        const resultMessage = `${staged.size} fornecedor(es) válidos processados: ${added} incluídos, ${updated} atualizados${invalidRows ? ` e ${invalidRows} linha(s) inválida(s) ignoradas` : ''}.`;
        SettingsController.setSupplierImportFeedback(resultMessage);
        UI.toast('success', 'Importação concluída', resultMessage);
      } catch (error) {
        console.error('Falha na importação de fornecedores:', error);
        if (Dom.refs.supplierFile) Dom.refs.supplierFile.value = '';
        const message = error?.message || 'Não foi possível processar a planilha.';
        SettingsController.setSupplierImportFeedback(message);
        UI.toast('error', 'Falha na importação', message);
      }
    },

    downloadSupplierTemplate() {
      const csv = '\uFEFFCNPJ;NOME DO FORNECEDOR\r\n12.345.678/0001-90;Fornecedor Exemplo Ltda';
      FileController.downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'modelo-fornecedores.csv');
    },

    deleteSupplier(cnpj) {
      if (!AccessControl.require('settings_manage', 'Somente Fiscal pode excluir fornecedores.')) return;
      const supplier = AppState.data.settings.suppliers.find(item => item.cnpj === cnpj);
      if (!supplier) return;

      ConfirmController.open(
        'Excluir fornecedor?',
        `${supplier.name} será removido do cadastro. Os registros fiscais existentes serão preservados.`,
        'Excluir',
        () => {
          AppState.data.settings.suppliers = AppState.data.settings.suppliers.filter(item => item.cnpj !== cnpj);
          Persistence.save();
          Renderer.renderSettings();
          UI.toast('success', 'Fornecedor excluído', 'O cadastro foi removido sem alterar o histórico das NF-e.');
        }
      );
    },

    syncDriverFormFromDocument() {
      if (!Dom.refs.driverSettingsDocument || !Dom.refs.driverSettingsName || !Dom.refs.driverSettingsVehicle) return;
      const typedKey = DriverDirectory.documentKey(Dom.refs.driverSettingsDocument.value);
      const match = DriverDirectory.findByDocument(Dom.refs.driverSettingsDocument.value);
      const loadedKey = String(Dom.refs.driverSettingsDocument.dataset.loadedDriverKey || '');

      if (match) {
        Dom.refs.driverSettingsName.value = match.name;
        Dom.refs.driverSettingsVehicle.value = match.vehicle || '';
        Dom.refs.driverSettingsDocument.dataset.loadedDriverKey = DriverDirectory.documentKey(match.document);
        return;
      }

      if (loadedKey && loadedKey !== typedKey) {
        Dom.refs.driverSettingsName.value = '';
        Dom.refs.driverSettingsVehicle.value = '';
        delete Dom.refs.driverSettingsDocument.dataset.loadedDriverKey;
      }
    },

    saveDriver() {
      if (!AccessControl.require('settings_manage', 'Somente Fiscal pode alterar motoristas.')) return;
      const documentValue = DriverDirectory.normalizeDocument(Dom.refs.driverSettingsDocument?.value);
      const documentKey = DriverDirectory.documentKey(documentValue);
      const rawName = String(Dom.refs.driverSettingsName?.value || '').trim().replace(/\s+/g, ' ');
      const name = rawName ? `${rawName.charAt(0).toLocaleUpperCase('pt-BR')}${rawName.slice(1)}` : '';
      const vehicle = DriverDirectory.normalizeVehicle(Dom.refs.driverSettingsVehicle?.value);

      if (documentKey.length < 5) {
        UI.toast('warning', 'Documento obrigatório', 'Informe um CPF ou RG válido para identificar o motorista.');
        Dom.refs.driverSettingsDocument?.focus();
        return;
      }
      if (!name) {
        UI.toast('warning', 'Nome obrigatório', 'Informe o nome do motorista vinculado ao CPF ou RG.');
        Dom.refs.driverSettingsName?.focus();
        return;
      }

      const existing = AppState.data.settings.drivers.find(item => DriverDirectory.documentKey(item.document) === documentKey);
      if (existing) {
        existing.document = documentValue;
        existing.name = name;
        if (vehicle) existing.vehicle = vehicle;
      } else {
        AppState.data.settings.drivers.push({ document: documentValue, name, vehicle });
      }

      Persistence.save();
      Dom.refs.driverSettingsDocument.value = '';
      delete Dom.refs.driverSettingsDocument.dataset.loadedDriverKey;
      Dom.refs.driverSettingsName.value = '';
      Dom.refs.driverSettingsVehicle.value = '';
      Renderer.renderSettings();
      DriverDirectory.syncFromDocument();
      UI.toast('success', existing ? 'Motorista atualizado' : 'Motorista adicionado', `${name} foi vinculado ao documento ${documentValue}.`);
    },

    deleteDriver(key) {
      if (!AccessControl.require('settings_manage', 'Somente Fiscal pode excluir motoristas.')) return;
      const driver = AppState.data.settings.drivers.find(item => DriverDirectory.documentKey(item.document) === String(key || ''));
      if (!driver) return;

      ConfirmController.open(
        'Excluir motorista?',
        `${driver.name} será removido do cadastro por CPF/RG. As NF-e já registradas continuarão preservando os dados históricos do transporte.`,
        'Excluir',
        () => {
          AppState.data.settings.drivers = AppState.data.settings.drivers.filter(item => DriverDirectory.documentKey(item.document) !== String(key || ''));
          Persistence.save();
          Renderer.renderSettings();
          DriverDirectory.syncFromDocument();
          UI.toast('success', 'Motorista excluído', 'O vínculo por CPF/RG foi removido do cadastro.');
        }
      );
    },

    addOccurrenceType() {
      if (!AccessControl.require('settings_manage', 'Somente Fiscal pode alterar tipos de ocorrência.')) return;
      const label = Dom.refs.newOccurrenceType.value.trim();
      if (!label) {
        UI.toast('warning', 'Descrição obrigatória', 'Informe o nome do tipo de ocorrência.');
        Dom.refs.newOccurrenceType.focus();
        return;
      }

      const duplicate = AppState.data.settings.occurrenceTypes.some(item => item.label.toLocaleLowerCase('pt-BR') === label.toLocaleLowerCase('pt-BR'));
      if (duplicate) {
        UI.toast('warning', 'Tipo já cadastrado', 'Já existe um tipo de ocorrência com essa descrição.');
        return;
      }

      AppState.data.settings.occurrenceTypes.push({ id: `custom_${Date.now()}`, label });
      Dom.refs.newOccurrenceType.value = '';
      Persistence.save();
      Renderer.renderSettings();
      UI.toast('success', 'Tipo adicionado', 'A nova classificação já está disponível nas ocorrências.');
    },

    deleteOccurrenceType(id) {
      if (!AccessControl.require('settings_manage', 'Somente Fiscal pode excluir tipos de ocorrência.')) return;
      const type = AppState.data.settings.occurrenceTypes.find(item => item.id === id);
      if (!type) return;
      if (AppState.data.settings.occurrenceTypes.length <= 1) {
        UI.toast('warning', 'Exclusão bloqueada', 'Mantenha pelo menos um tipo de ocorrência disponível.');
        return;
      }

      ConfirmController.open(
        'Excluir tipo de ocorrência?',
        `${type.label} deixará de aparecer em novos registros. O histórico existente será preservado.`,
        'Excluir',
        () => {
          AppState.data.settings.occurrenceTypes = AppState.data.settings.occurrenceTypes.filter(item => item.id !== id);
          Persistence.save();
          Renderer.renderSettings();
          UI.toast('success', 'Tipo excluído', 'A classificação foi removida das novas ocorrências.');
        }
      );
    }
  });

  const FileController = Object.freeze({
    downloadBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    },

    appendWorkbookSheet(workbook, name, rows) {
      const safeRows = rows.length ? rows : [{ Informação: 'Sem registros disponíveis.' }];
      const worksheet = window.XLSX.utils.json_to_sheet(safeRows);
      const keys = Object.keys(safeRows[0] || {});
      worksheet['!cols'] = keys.map(key => {
        const maxLength = Math.max(
          String(key).length,
          ...safeRows.slice(0, 500).map(row => String(row?.[key] ?? '').length)
        );
        return { wch: Math.min(42, Math.max(12, maxLength + 2)) };
      });
      if (worksheet['!ref']) worksheet['!autofilter'] = { ref: worksheet['!ref'] };
      window.XLSX.utils.book_append_sheet(workbook, worksheet, name.slice(0, 31));
    },

    exportManagerialReport() {
      if (!AccessControl.require('export_data', 'Seu perfil não possui permissão para gerar o relatório gerencial.')) return;
      if (!window.XLSX?.utils?.book_new || !window.XLSX?.writeFile) {
        UI.toast('error', 'Relatório indisponível', 'A biblioteca de planilhas não foi carregada. Verifique a conexão e tente novamente.');
        return;
      }

      const invoices = [...AppState.data.invoices].sort((first, second) => new Date(first.entryAt) - new Date(second.entryAt));
      const occurrences = invoices.flatMap(invoice => (invoice.occurrences || []).map(occurrence => ({ invoice, occurrence })));
      const generatedAt = new Date().toISOString();

      const overviewRows = Object.values(UNITS).map(unit => {
        const unitInvoices = invoices.filter(invoice => invoice.unitId === unit.id);
        const received = unitInvoices.filter(invoice => invoice.receivedAt);
        const receivedDurations = received.map(invoice => new Date(invoice.receivedAt) - new Date(invoice.entryAt)).filter(value => value >= 0);
        const completedDurations = unitInvoices.filter(invoice => invoice.completedAt).map(invoice => new Date(invoice.completedAt) - new Date(invoice.entryAt)).filter(value => value >= 0);
        const slaMinutes = Domain.getSlaMinutes(unit.id);
        const withinSla = received.filter(invoice => (new Date(invoice.receivedAt) - new Date(invoice.entryAt)) <= slaMinutes * 60000);
        return {
          Unidade: unit.name,
          'NF-e totais': unitInvoices.length,
          'Primeiro check realizado hoje': unitInvoices.filter(invoice => DateUtils.isToday(invoice.entryAt)).length,
          'Na fila do Almoxarifado': unitInvoices.filter(invoice => invoice.status === 'entry_registered').length,
          'Em conferência no Almoxarifado': unitInvoices.filter(invoice => invoice.status === 'receiving').length,
          'Em tratativa com Compras': unitInvoices.filter(invoice => invoice.status === 'divergence').length,
          'Aguardando segundo check': unitInvoices.filter(invoice => invoice.status === 'awaiting_double_check').length,
          'Devolução aguardando segundo check': unitInvoices.filter(invoice => invoice.status === 'return_awaiting_double_check').length,
          'Concluída': unitInvoices.filter(invoice => invoice.status === 'completed').length,
          'Devolução concluída': unitInvoices.filter(invoice => invoice.status === 'returned').length,
          'SLA (min)': slaMinutes,
          'Atendimento SLA': received.length ? `${Math.round((withinSla.length / received.length) * 100)}%` : '—',
          'Recebimento médio': DateUtils.formatDuration(Utils.average(receivedDurations)),
          'Ciclo médio total': DateUtils.formatDuration(Utils.average(completedDurations)),
          'Relatório gerado em': DateUtils.formatDateTime(generatedAt)
        };
      });

      const portariaRows = invoices.map(invoice => ({
        Unidade: invoice.unitName,
        'Chave NF-e': invoice.accessKey || '',
        'Nota Fiscal': Format.invoiceNumber(invoice.number),
        Série: Format.series(invoice.series),
        Fornecedor: Domain.getSupplierDisplay(invoice),
        CNPJ: invoice.cnpj ? Format.cnpj(invoice.cnpj) : '',
        Motorista: invoice.driverName || '',
        'CPF ou RG': invoice.driverDocument || '',
        Veículo: invoice.vehicle || '',
        Situação: STATUS[invoice.status]?.label || invoice.status,
        'Entrada em': DateUtils.formatDateTime(invoice.entryAt),
        'Registrada por': invoice.entryBy || '',
        'Segundo check em': DateUtils.formatDateTime(invoice.doubleCheckAt),
        'Segundo check por': invoice.doubleCheckBy || ''
      }));

      const warehouseRows = invoices.map(invoice => ({
        Unidade: invoice.unitName,
        'Nota Fiscal': Format.invoiceNumber(invoice.number),
        Série: Format.series(invoice.series),
        Fornecedor: Domain.getSupplierDisplay(invoice),
        Situação: STATUS[invoice.status]?.label || invoice.status,
        'Entrada em': DateUtils.formatDateTime(invoice.entryAt),
        'Recebimento iniciado em': DateUtils.formatDateTime(invoice.receivingStartedAt),
        'Recebimento iniciado por': invoice.receivingStartedBy || '',
        'Recebido em': DateUtils.formatDateTime(invoice.receivedAt),
        'Recebido por': invoice.receivedBy || '',
        'Tempo de recebimento': Domain.formatReceivingDuration(invoice),
        'Ocorrência ativa': Domain.getActiveOccurrence(invoice)?.typeLabel || '',
        'Devolução em': DateUtils.formatDateTime(invoice.returnedAt),
        'Motivo da devolução': invoice.returnReason || ''
      }));

      const purchasingRows = occurrences.map(({ invoice, occurrence }) => ({
        Unidade: invoice.unitName,
        'Nota Fiscal': Format.invoiceNumber(invoice.number),
        Fornecedor: Domain.getSupplierDisplay(invoice),
        'Tipo de ocorrência': occurrence.typeLabel || Domain.getOccurrenceTypeLabel(occurrence.type),
        'Descrição do problema': occurrence.description || '',
        'Ocorrência registrada em': DateUtils.formatDateTime(occurrence.createdAt),
        'Ocorrência registrada por': occurrence.createdBy || '',
        'Tratativa de Compras': occurrence.purchaseTreatment || '',
        'Decisão de Compras': occurrence.purchaseDecision === 'resolved' ? 'Liberada' : occurrence.purchaseDecision === 'rejected' ? 'Rejeitada / Devolução' : 'Pendente',
        'Tratativa realizada em': DateUtils.formatDateTime(occurrence.purchaseHandledAt),
        'Responsável Compras': occurrence.purchaseHandledBy || '',
        'Ocorrência resolvida em': DateUtils.formatDateTime(occurrence.resolvedAt),
        'Ocorrência resolvida por': occurrence.resolvedBy || ''
      }));

      const traceRows = invoices.map(invoice => {
        const latestPurchase = Domain.getLatestPurchasingOccurrence(invoice);
        return {
          Unidade: invoice.unitName,
          'Chave NF-e': invoice.accessKey || '',
          'Nota Fiscal': Format.invoiceNumber(invoice.number),
          Série: Format.series(invoice.series),
          CNPJ: invoice.cnpj ? Format.cnpj(invoice.cnpj) : '',
          Fornecedor: Domain.getSupplierDisplay(invoice),
          Motorista: invoice.driverName || '',
          'CPF ou RG': invoice.driverDocument || '',
          Veículo: invoice.vehicle || '',
          Situação: STATUS[invoice.status]?.label || invoice.status,
          Entrada: DateUtils.formatDateTime(invoice.entryAt),
          Recebimento: DateUtils.formatDateTime(invoice.receivedAt),
          'Decisão de devolução': DateUtils.formatDateTime(invoice.returnApprovedAt),
          'Responsável decisão devolução': invoice.returnApprovedBy || '',
          Devolução: DateUtils.formatDateTime(invoice.returnedAt),
          'Segundo check': DateUtils.formatDateTime(invoice.doubleCheckAt),
          'Tempo de recebimento': Domain.formatReceivingDuration(invoice),
          'Tempo total': Domain.formatInvoiceCycle(invoice),
          'Responsável entrada': invoice.entryBy || '',
          'Responsável recebimento': invoice.receivedBy || '',
          'Responsável devolução': invoice.returnedBy || '',
          'Responsável pelo segundo check': invoice.doubleCheckBy || '',
          'Motivo devolução': invoice.returnReason || '',
          'Tratativa Compras': latestPurchase?.purchaseTreatment || '',
          'Decisão Compras': latestPurchase?.purchaseDecision || '',
          'Responsável Compras': latestPurchase?.purchaseHandledBy || '',
          'Data tratativa Compras': DateUtils.formatDateTime(latestPurchase?.purchaseHandledAt)
        };
      });

      const occurrenceRows = occurrences.map(({ invoice, occurrence }) => ({
        Unidade: invoice.unitName,
        'Nota Fiscal': Format.invoiceNumber(invoice.number),
        'ID ocorrência': occurrence.id,
        Tipo: occurrence.typeLabel || Domain.getOccurrenceTypeLabel(occurrence.type),
        Descrição: occurrence.description || '',
        'Criada em': DateUtils.formatDateTime(occurrence.createdAt),
        'Criada por': occurrence.createdBy || '',
        'Resolvida em': DateUtils.formatDateTime(occurrence.resolvedAt),
        'Resolvida por': occurrence.resolvedBy || '',
        'Tratativa Compras': occurrence.purchaseTreatment || '',
        'Decisão Compras': occurrence.purchaseDecision || '',
        'Compras tratou em': DateUtils.formatDateTime(occurrence.purchaseHandledAt),
        'Compras responsável': occurrence.purchaseHandledBy || ''
      }));

      const auditRows = [...AppState.data.auditEvents]
        .sort((first, second) => new Date(first.at) - new Date(second.at))
        .map(event => ({
          Unidade: event.unitName || UNITS[event.unitId]?.name || event.unitId || '',
          'ID NF-e': event.invoiceId || '',
          Ação: event.action || '',
          Evento: event.label || '',
          Data: DateUtils.formatDateTime(event.at),
          Usuário: event.user || '',
          'Situação anterior': STATUS[event.previousStatus]?.label || event.previousStatus || '',
          'Nova situação': STATUS[event.newStatus]?.label || event.newStatus || '',
          Observação: event.note || ''
        }));

      const supplierRows = [...AppState.data.settings.suppliers]
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map(item => ({ CNPJ: Format.cnpj(item.cnpj), 'Nome do fornecedor': item.name }));

      const driverRows = [...AppState.data.settings.drivers]
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map(item => ({ Motorista: item.name, 'CPF ou RG': item.document, Veículo: item.vehicle || '' }));

      const typeRows = AppState.data.settings.occurrenceTypes.map(item => ({ ID: item.id, 'Tipo de ocorrência': item.label }));
      const settingsRows = Object.values(UNITS).map(unit => ({
        Unidade: unit.name,
        Código: unit.code,
        'Prazo de recebimento (min)': Domain.getSlaMinutes(unit.id),
        Tema: AppState.data.settings.theme || 'light'
      }));
      const userRows = USERS.map(user => ({
        Usuário: user.username,
        Nome: user.name,
        Perfil: ACCESS_PROFILES[user.profile]?.label || user.profile,
        Unidade: UNITS[user.unitId]?.name || user.unitId
      }));

      const workbook = window.XLSX.utils.book_new();
      workbook.Props = {
        Title: 'Relatório Gerencial - Controle de Entradas Fiscais',
        Subject: 'Consolidação completa do sistema',
        Author: 'Controle de Entradas Fiscais',
        CreatedDate: new Date()
      };

      FileController.appendWorkbookSheet(workbook, 'Visao Geral', overviewRows);
      FileController.appendWorkbookSheet(workbook, 'Portaria', portariaRows);
      FileController.appendWorkbookSheet(workbook, 'Almoxarifado', warehouseRows);
      FileController.appendWorkbookSheet(workbook, 'Compras', purchasingRows);
      FileController.appendWorkbookSheet(workbook, 'Rastreabilidade', traceRows);
      FileController.appendWorkbookSheet(workbook, 'Indicadores', overviewRows);
      FileController.appendWorkbookSheet(workbook, 'Ocorrencias', occurrenceRows);
      FileController.appendWorkbookSheet(workbook, 'Auditoria', auditRows);
      FileController.appendWorkbookSheet(workbook, 'Fornecedores', supplierRows);
      FileController.appendWorkbookSheet(workbook, 'Motoristas', driverRows);
      FileController.appendWorkbookSheet(workbook, 'Tipos de Ocorrencia', typeRows);
      FileController.appendWorkbookSheet(workbook, 'Configuracoes', settingsRows);
      FileController.appendWorkbookSheet(workbook, 'Usuarios', userRows);

      const filename = `relatorio-gerencial-entradas-fiscais-${DateUtils.toKey(new Date())}.xlsx`;
      window.XLSX.writeFile(workbook, filename, { compression: true });
      UI.toast('success', 'Relatório gerencial gerado', 'O arquivo XLSX foi criado com abas separadas para operação, rastreabilidade, cadastros e auditoria.');
    },

    exportCsv() {
      if (!AccessControl.require('export_data', 'Seu perfil não possui permissão para exportar dados de rastreabilidade.')) return;
      const items = Domain.getFilteredTraceInvoices();
      if (!items.length) {
        UI.toast('warning', 'Sem dados para exportar', 'Nenhum registro atende aos filtros atuais.');
        return;
      }

      const header = [
        'Chave NF-e', 'Nota Fiscal', 'Série', 'CNPJ', 'Fornecedor', 'Unidade', 'Motorista', 'CPF ou RG', 'Veículo', 'Situação', 'Entrada',
        'Recebimento', 'Decisão de devolução', 'Responsável decisão devolução', 'Devolução', 'Segundo check', 'Tempo de Recebimento', 'Tempo Total', 'Responsável Entrada',
        'Responsável Recebimento', 'Responsável pela devolução', 'Responsável pelo segundo check', 'Motivo da devolução',
        'Tratativa de Compras', 'Decisão de Compras', 'Responsável Compras', 'Data tratativa Compras'
      ];

      const rows = items.map(invoice => [
        invoice.accessKey || '',
        Format.invoiceNumber(invoice.number),
        Format.series(invoice.series),
        invoice.cnpj ? Format.cnpj(invoice.cnpj) : '',
        Domain.getSupplierDisplay(invoice),
        invoice.unitName,
        invoice.driverName || '',
        invoice.driverDocument || '',
        invoice.vehicle || '',
        STATUS[invoice.status]?.label || invoice.status,
        DateUtils.formatDateTime(invoice.entryAt),
        DateUtils.formatDateTime(invoice.receivedAt),
        DateUtils.formatDateTime(invoice.returnApprovedAt),
        invoice.returnApprovedBy || '',
        DateUtils.formatDateTime(invoice.returnedAt),
        DateUtils.formatDateTime(invoice.doubleCheckAt),
        Domain.formatReceivingDuration(invoice),
        Domain.formatInvoiceCycle(invoice),
        invoice.entryBy || '',
        invoice.receivedBy || '',
        invoice.returnedBy || '',
        invoice.doubleCheckBy || '',
        invoice.returnReason || '',
        Domain.getLatestPurchasingOccurrence(invoice)?.purchaseTreatment || '',
        Domain.getLatestPurchasingOccurrence(invoice)?.purchaseDecision || '',
        Domain.getLatestPurchasingOccurrence(invoice)?.purchaseHandledBy || '',
        DateUtils.formatDateTime(Domain.getLatestPurchasingOccurrence(invoice)?.purchaseHandledAt)
      ]);

      const csv = `\uFEFF${[header, ...rows].map(row => row.map(Format.csvCell).join(';')).join('\r\n')}`;
      FileController.downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `controle-entradas-rastreabilidade-${DateUtils.toKey(new Date())}.csv`);
      UI.toast('success', 'Arquivo gerado', `${items.length} registro(s) exportado(s) conforme os filtros atuais.`);
    }
  });

  const ConfirmController = Object.freeze({
    open(title, message, acceptLabel, action) {
      Dom.setText(Dom.refs.confirmTitle, title);
      Dom.setText(Dom.refs.confirmMessage, message);
      Dom.setText(Dom.refs.confirmAccept, acceptLabel);
      AppState.confirmAction = action;
      DialogService.open(Dom.refs.confirmModal, Dom.refs.confirmCancel);
    },

    close() {
      DialogService.close(Dom.refs.confirmModal);
      AppState.confirmAction = null;
    },

    accept() {
      const action = AppState.confirmAction;
      ConfirmController.close();
      if (typeof action === 'function') action();
    }
  });

  const ThemeController = Object.freeze({
    toggle() {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      AppState.data.settings.theme = next;
      UI.applyTheme(next);
      Persistence.save();
      Renderer.renderChartsOnly();
    }
  });

  const FullscreenController = Object.freeze({
    async toggle() {
      try {
        if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
        else await document.exitFullscreen();
      } catch (error) {
        console.error('Falha ao alternar tela cheia:', error);
        UI.toast('warning', 'Tela cheia indisponível', 'O navegador bloqueou a solicitação de tela cheia.');
      }
    }
  });

  const VoiceSearch = {
    recognition: null,
    activeButton: null,

    cleanup() {
      if (this.activeButton) {
        this.activeButton.classList.remove('voice-button--listening');
        this.activeButton.setAttribute('aria-pressed', 'false');
      }
      this.activeButton = null;
      this.recognition = null;
    },

    start(button) {
      const targetId = button?.dataset?.voiceTarget;
      const input = targetId ? document.getElementById(targetId) : null;
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

      if (!(input instanceof HTMLInputElement)) return;
      if (!Recognition) {
        UI.toast('warning', 'Pesquisa por voz indisponível', 'Este navegador não oferece reconhecimento de fala. Use a digitação normalmente.');
        return;
      }

      if (this.recognition) {
        try { this.recognition.abort(); } catch {}
        this.cleanup();
      }

      const recognition = new Recognition();
      recognition.lang = 'pt-BR';
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      this.recognition = recognition;
      this.activeButton = button;
      button.classList.add('voice-button--listening');
      button.setAttribute('aria-pressed', 'true');

      recognition.onresult = event => {
        const transcript = String(event.results?.[0]?.[0]?.transcript || '').trim();
        if (!transcript) return;
        input.value = transcript;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
      };
      recognition.onerror = event => {
        const denied = ['not-allowed', 'service-not-allowed'].includes(event.error);
        UI.toast('warning', 'Não foi possível usar o microfone', denied ? 'Autorize o acesso ao microfone no navegador para usar a pesquisa por voz.' : 'O reconhecimento de voz não pôde ser concluído. Tente novamente.');
      };
      recognition.onend = () => this.cleanup();

      try {
        recognition.start();
      } catch {
        this.cleanup();
        UI.toast('warning', 'Microfone indisponível', 'Não foi possível iniciar o reconhecimento de voz neste navegador.');
      }
    }
  };

  const Actions = {
    'toggle-password': () => AuthController.togglePassword(),
    'voice-search': element => VoiceSearch.start(element),
    'toggle-mobile-menu': () => Navigation.toggleMobileMenu(),
    'toggle-theme': () => ThemeController.toggle(),
    'toggle-fullscreen': () => FullscreenController.toggle(),
    'toggle-user-menu': () => UserMenu.toggle(),
    'logout': () => AuthController.logout(),
    'process-scan': () => InvoiceOperations.processScan(),
    'clear-scan': () => InvoiceOperations.resetScanner(),
    'clear-driver': () => DriverDirectory.clear(),
    'clear-warehouse-filters': () => FilterController.clearWarehouse(),
    'clear-purchases-filters': () => FilterController.clearPurchases(),
    'clear-trace-filters': () => FilterController.clearTrace(),
    'trace-page-prev': () => FilterController.changeTracePage(-1),
    'trace-page-next': () => FilterController.changeTracePage(1),
    'export-csv': () => FileController.exportCsv(),
    'export-managerial-report': () => FileController.exportManagerialReport(),
    'save-sla': () => SettingsController.saveSla(),
    'save-supplier': () => SettingsController.saveSupplier(),
    'save-driver': () => SettingsController.saveDriver(),
    'download-supplier-template': () => SettingsController.downloadSupplierTemplate(),
    'add-occurrence-type': () => SettingsController.addOccurrenceType(),
    'start-receiving': element => InvoiceOperations.startReceiving(element.dataset.invoiceId),
    'confirm-receiving': element => InvoiceOperations.confirmReceiving(element.dataset.invoiceId),
    'open-invoice': element => DetailController.open(element.dataset.invoiceId),
    'close-detail': () => DetailController.close(),
    'add-occurrence': element => InvoiceOperations.addOccurrence(element.dataset.invoiceId),
    'purchase-resolve': element => PurchasingController.resolve(element.dataset.invoiceId),
    'purchase-reject': element => PurchasingController.reject(element.dataset.invoiceId),
    'mark-returned': element => InvoiceOperations.markReturned(element.dataset.invoiceId),
    'delete-supplier': element => SettingsController.deleteSupplier(element.dataset.supplierCnpj),
    'delete-driver': element => SettingsController.deleteDriver(element.dataset.driverKey),
    'delete-occurrence-type': element => SettingsController.deleteOccurrenceType(element.dataset.occurrenceTypeId),
    'cancel-confirm': () => ConfirmController.close(),
    'accept-confirm': () => ConfirmController.accept(),
    'close-toast': element => element.closest('.toast')?.remove()
  };

  const Events = {
    debouncedGlobalSearch: null,
    debouncedChartResize: null,

    bind() {
      this.debouncedGlobalSearch = Utils.debounce(() => FilterController.applyGlobalSearch(false), CONFIG.searchDebounceMs);
      this.debouncedChartResize = Utils.debounce(() => {
        if (!Navigation.isMobileLayout() && Dom.refs.sidebar.classList.contains('sidebar--open')) Navigation.closeMobileMenu();
        Navigation.syncSidebarAccessibility();
      }, CONFIG.chartResizeDebounceMs);

      document.addEventListener('click', event => this.handleClick(event));
      document.addEventListener('input', event => this.handleInput(event));
      document.addEventListener('change', event => this.handleChange(event));
      document.addEventListener('submit', event => this.handleSubmit(event));
      document.addEventListener('keydown', event => this.handleKeydown(event));
      document.addEventListener('cancel', event => this.handleDialogCancel(event), true);
      document.addEventListener('fullscreenchange', UI.updateFullscreenButton);
      document.addEventListener('visibilitychange', () => {
        const video = document.getElementById('loginBackgroundVideo');
        if (document.visibilityState === 'hidden') {
          video?.pause();
          return;
        }

        UI.updateClock();
        if (AppState.currentUser) {
          SessionHeartbeat.beat();
          SessionHeartbeat.noteActivity();
        }

        if (!AppState.currentUser && !Dom.refs.loginScreen?.hidden && video instanceof HTMLVideoElement && !MotionController.prefersReducedMotion()) {
          const playback = video.play();
          if (playback && typeof playback.catch === 'function') playback.catch(() => undefined);
        }
      });
      window.addEventListener('focus', () => {
        if (!AppState.currentUser) return;
        SessionHeartbeat.beat();
        SessionHeartbeat.noteActivity();
      });
      window.addEventListener('resize', this.debouncedChartResize);
    },

    handleClick(event) {
      SessionHeartbeat.noteActivity();
      const actionElement = event.target.closest('[data-action]');
      if (actionElement) {
        const handler = Actions[actionElement.dataset.action];
        if (handler) {
          event.preventDefault();
          handler(actionElement, event);
          return;
        }
      }

      const viewButton = event.target.closest('[data-view]');
      if (viewButton) {
        Navigation.switchView(viewButton.dataset.view);
        return;
      }

      const openViewButton = event.target.closest('[data-open-view]');
      if (openViewButton) {
        Navigation.switchView(openViewButton.dataset.openView);
        return;
      }

      const drilldownButton = event.target.closest('[data-drilldown]');
      if (drilldownButton) {
        DrilldownController.open(drilldownButton.dataset.drilldown);
        return;
      }

      const warehouseFilterButton = event.target.closest('[data-warehouse-filter]');
      if (warehouseFilterButton) {
        FilterController.setWarehouseFilter(warehouseFilterButton);
        return;
      }

      const purchasesFilterButton = event.target.closest('[data-purchases-filter]');
      if (purchasesFilterButton) {
        FilterController.setPurchasesFilter(purchasesFilterButton);
        return;
      }

      const periodButton = event.target.closest('[data-period]');
      if (periodButton) {
        FilterController.setAnalyticsPeriod(periodButton);
        return;
      }

      const closeDialogButton = event.target.closest('[data-close-modal]');
      if (closeDialogButton) {
        const dialog = document.getElementById(closeDialogButton.dataset.closeModal);
        DialogService.close(dialog);
        return;
      }

      if (event.target === Dom.refs.sidebarBackdrop) {
        Navigation.closeMobileMenu();
        return;
      }

      if (event.target instanceof HTMLDialogElement) {
        if (event.target === Dom.refs.drilldownModal) DialogService.close(Dom.refs.drilldownModal);
        if (event.target === Dom.refs.detailBackdrop) DetailController.close();
        if (event.target === Dom.refs.confirmModal) ConfirmController.close();
        return;
      }

      if (!Dom.refs.userMenu.hidden && !event.target.closest('.user-menu')) UserMenu.close();
    },

    handleInput(event) {
      SessionHeartbeat.noteActivity();
      const { target } = event;
      if (!(target instanceof HTMLInputElement)) return;

      if (target.matches('[data-uppercase="true"]')) {
        const cursor = target.selectionStart;
        const upperValue = target.value.toLocaleUpperCase('pt-BR');
        if (upperValue !== target.value) {
          target.value = upperValue;
          if (Number.isInteger(cursor)) target.setSelectionRange(cursor, cursor);
        }
      }

      if (target.id === 'supplierCnpj') {
        SettingsController.syncSupplierCnpjMask();
        return;
      }

      if (target.id === 'driverSettingsDocument') {
        SettingsController.syncDriverFormFromDocument();
        return;
      }

      if (target.id === 'driverDocument') {
        DriverDirectory.syncFromDocument();
        return;
      }

      if (target.id === 'supplierSearch') {
        Renderer.renderSupplierSettings();
        return;
      }

      if (target.id === 'driverSettingsSearch') {
        Renderer.renderDriverSettings();
        return;
      }

      if (target.id === 'occurrenceTypeSearch') {
        Renderer.renderOccurrenceTypeSettings();
        return;
      }

      if (target.id === 'globalSearch') {
        this.debouncedGlobalSearch();
        return;
      }

      if (target.id === 'warehouseSearch') {
        FilterController.updateWarehouseSearch(target.value);
        return;
      }

      if (target.id === 'purchasesSearch') {
        FilterController.updatePurchasesSearch(target.value);
        return;
      }

      if (['traceSearch', 'traceDateFrom', 'traceDateTo'].includes(target.id)) FilterController.syncTrace();
    },

    handleChange(event) {
      SessionHeartbeat.noteActivity();
      const { target } = event;
      if (!(target instanceof HTMLElement)) return;

      if (target.id === 'loginUnit' && target instanceof HTMLSelectElement) {
        AuthController.populateProfilesForUnit(target.value);
        return;
      }

      if (target.id === 'loginProfile' && target instanceof HTMLSelectElement) {
        AuthController.syncLoginUser();
        return;
      }

      if (target.id === 'unitScopeSelect' && target instanceof HTMLSelectElement) {
        UnitScopeController.setUnit(target.value);
        return;
      }

      if (target.id === 'driverSettingsDocument') {
        SettingsController.syncDriverFormFromDocument();
        return;
      }

      if (target.id === 'driverDocument') {
        DriverDirectory.syncFromDocument();
        return;
      }

      if (['traceStatus', 'traceSort'].includes(target.id)) {
        FilterController.syncTrace();
        return;
      }

      if (target.id === 'supplierFile' && target instanceof HTMLInputElement && target.files?.[0]) {
        SettingsController.importSuppliers(target.files[0]);
        return;
      }

    },

    handleSubmit(event) {
      SessionHeartbeat.noteActivity();
      if (event.target === Dom.refs.loginForm) {
        AuthController.login(event);
        return;
      }

      if (event.target === Dom.refs.globalSearchForm) {
        event.preventDefault();
        FilterController.applyGlobalSearch(true);
        return;
      }

      if (event.target === Dom.refs.supplierForm) {
        event.preventDefault();
        SettingsController.saveSupplier();
        return;
      }

      if (event.target === Dom.refs.driverSettingsForm) {
        event.preventDefault();
        SettingsController.saveDriver();
        return;
      }

      if (event.target === Dom.refs.occurrenceTypeForm) {
        event.preventDefault();
        SettingsController.addOccurrenceType();
        return;
      }

      event.preventDefault();
    },

    handleKeydown(event) {
      SessionHeartbeat.noteActivity();
      if (event.target === Dom.refs.scanInput && event.key === 'Enter') {
        event.preventDefault();
        InvoiceOperations.processScan();
        return;
      }

      if (event.key !== 'Escape') return;
      if (Dom.refs.sidebar.classList.contains('sidebar--open')) Navigation.closeMobileMenu();
      else if (!Dom.refs.userMenu.hidden) UserMenu.close();
    },

    handleDialogCancel(event) {
      if (event.target === Dom.refs.detailBackdrop) AppState.detailInvoiceId = null;
      if (event.target === Dom.refs.confirmModal) AppState.confirmAction = null;
    }
  };

  const App = Object.freeze({
    init() {
      Dom.cache();
      Navigation.syncSidebarAccessibility();
      AppState.data = StorageService.load('light');
      AppState.data.settings.theme = 'light';
      UI.applyTheme('light');
      Events.bind();
      AuthController.populateUsers();
      AuthController.restore();
      IconService.refresh(document);
      UI.updateClock();
      UI.updateFullscreenButton();
      window.setInterval(() => {
        if (document.visibilityState === 'visible') UI.updateClock();
      }, 1000);
      App.exposeTestApi();
    },

    exposeTestApi() {
      window.ControleFiscal = Object.freeze({
        validateNfeKey: value => NfeService.parse(value),
        calculateNfeDv: NfeService.calculateDv,
        validateCnpj: NfeService.validateCnpj,
        buildAccessKey: NfeService.buildAccessKey,
        validarChaveNfe: value => NfeService.parse(value),
        calcularDigitoVerificador: NfeService.calculateDv,
        validarCnpj: NfeService.validateCnpj,
        construirChaveAcesso: NfeService.buildAccessKey,
        sessionTimeoutMs: CONFIG.idleTimeoutMs
      });
    }
  });

  document.addEventListener('DOMContentLoaded', App.init, { once: true });
})();
