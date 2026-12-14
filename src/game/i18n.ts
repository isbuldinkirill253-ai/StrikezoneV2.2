import type { Language, TouchButtonId, WeaponId } from './types';

export interface TranslationSet {
  title: string;
  subtitle: string;
  chooseSide: string;
  ctName: string;
  tName: string;
  ctShort: string;
  tShort: string;
  controlScheme: string;
  modeAuto: string;
  modeTouch: string;
  modeDesktop: string;
  startMatch: string;
  controlsHintDesktop: string;
  controlsHintTouch: string;
  round: string;
  buyPhase: string;
  bombPlanted: string;
  ctWin: string;
  tWin: string;
  reasonEliminated: string;
  reasonBombExploded: string;
  reasonBombDefused: string;
  reasonTimeExpired: string;
  buyMenuTitle: string;
  close: string;
  gearSection: string;
  pistolsSection: string;
  smgsSection: string;
  riflesSection: string;
  kevlarHelmet: string;
  defuseKit: string;
  owned: string;
  cantAfford: string;
  pauseTitle: string;
  resume: string;
  customizeHud: string;
  restartMatch: string;
  returnTitle: string;
  sensitivity: string;
  resetLayout: string;
  saveLayout: string;
  dragHint: string;
  victory: string;
  defeat: string;
  playAgain: string;
  scoreboard: string;
  playerCol: string;
  killsCol: string;
  deathsCol: string;
  cashCol: string;
  accuracy: string;
  headshotRate: string;
  roundsWon: string;
  clickToAim: string;
  reloading: string;
  planting: string;
  defusing: string;
  holdPlant: string;
  holdDefuse: string;
  youLabel: string;
  wallbang: string;
  headshot: string;
  c4Name: string;
  spectatingLabel: string;
  spectateCycleHint: string;
  eliminatedLabel: string;
  modeSolo: string;
  modeLan: string;
  callsignLabel: string;
  createRoom: string;
  joinByCode: string;
  roomCodePlaceholder: string;
  joinBtn: string;
  activeLanRooms: string;
  noRoomsFound: string;
  roomCodeLabel: string;
  copyInviteLink: string;
  copiedLabel: string;
  switchTeam: string;
  fillWithBots: string;
  startLanMatch: string;
  waitingHost: string;
  leaveRoom: string;
  lanBadge: string;
  playersOnline: string;
  connectingLan: string;
  botDifficultyLabel: string;
  diffEasy: string;
  diffNormal: string;
  diffHard: string;
  casesBtn: string;
  casesTitle: string;
  tabCases: string;
  tabInventory: string;
  creditsLabel: string;
  openCaseBtn: string;
  openingCase: string;
  dropPoolLabel: string;
  equipSkinBtn: string;
  equippedSkinBtn: string;
  unequipSkinBtn: string;
  sellSkinBtn: string;
  inventoryEmpty: string;
  wonItemLabel: string;
  openAnotherBtn: string;
  floatLabel: string;
  inspectHint: string;
  selectMapLabel: string;
  mapLabel: string;
  inspectDragHint: string;
  tabCatalog: string;
  wearLabel: string;
  ownedTag: string;
  matchSetupLabel: string;
  buttonLabels: Record<TouchButtonId, string>;
  weaponRoles: Record<WeaponId, string>;
}

export const TRANSLATIONS: Record<Language, TranslationSet> = {
  ru: {
    title: 'STRIKE OPS',
    subtitle: 'Тактический 5v5 шутер · Закладка бомбы',
    chooseSide: 'Выбор стороны',
    ctName: 'Спецназ (CT)',
    tName: 'Террористы (T)',
    ctShort: 'CT',
    tShort: 'T',
    controlScheme: 'Управление',
    modeAuto: 'Авто',
    modeTouch: 'Сенсор',
    modeDesktop: 'ПК / Мышь',
    startMatch: 'В бой',
    controlsHintDesktop: 'WASD Движение · Shift Шаг · Ctrl Присед · ЛКМ Огонь · R Перезарядка · B Магазин · E Бомба · Esc Пауза',
    controlsHintTouch: 'Левый джойстик — движение · Правая зона — обзор · Кнопки настраиваются в паузе',
    round: 'Раунд',
    buyPhase: 'Закуп',
    bombPlanted: 'Бомба установлена',
    ctWin: 'Победа спецназа',
    tWin: 'Победа террористов',
    reasonEliminated: 'Все противники нейтрализованы',
    reasonBombExploded: 'Цель уничтожена зарядом C4',
    reasonBombDefused: 'Заряд C4 обезврежен',
    reasonTimeExpired: 'Время раунда истекло',
    buyMenuTitle: 'Арсенал раунда',
    close: 'Закрыть',
    gearSection: 'Снаряжение',
    pistolsSection: 'Пистолеты',
    smgsSection: 'Пистолеты-пулемёты',
    riflesSection: 'Винтовки',
    kevlarHelmet: 'Броня + Шлем',
    defuseKit: 'Набор сапёра',
    owned: 'В наличии',
    cantAfford: 'Недостаточно средств',
    pauseTitle: 'Пауза',
    resume: 'Продолжить',
    customizeHud: 'Настройка сенсорного HUD',
    restartMatch: 'Начать матч заново',
    returnTitle: 'Главное меню',
    sensitivity: 'Чувствительность обзора',
    resetLayout: 'Сбросить раскладку',
    saveLayout: 'Готово',
    dragHint: 'Перетаскивайте кнопки управления и настраивайте размер выбранного элемента',
    victory: 'Победа в матче',
    defeat: 'Поражение в матче',
    playAgain: 'Играть снова',
    scoreboard: 'Таблица счёта',
    playerCol: 'Боец',
    killsCol: 'Уб',
    deathsCol: 'См',
    cashCol: 'Бюджет',
    accuracy: 'Точность',
    headshotRate: 'В голову',
    roundsWon: 'Счёт по раундам',
    clickToAim: 'Нажмите на экран для захвата прицела',
    reloading: 'Перезарядка',
    planting: 'Закладка C4',
    defusing: 'Разминирование',
    holdPlant: 'Удерживайте E / кнопку C4 на точке',
    holdDefuse: 'Удерживайте E / кнопку для обезвреживания',
    youLabel: 'Вы',
    wallbang: 'Прострел',
    headshot: 'В голову',
    c4Name: 'Заряд C4',
    spectatingLabel: 'Наблюдение',
    spectateCycleHint: 'ЛКМ / Space — сменить игрока',
    eliminatedLabel: 'Вы выбыли из раунда',
    modeSolo: 'Бой с ботами',
    modeLan: 'Локальная сеть (LAN)',
    callsignLabel: 'Позывной',
    createRoom: 'Создать комнату',
    joinByCode: 'Код комнаты',
    roomCodePlaceholder: 'КОД',
    joinBtn: 'Войти',
    activeLanRooms: 'Комнаты в сети',
    noRoomsFound: 'Активных комнат пока нет — создайте свою',
    roomCodeLabel: 'Код комнаты',
    copyInviteLink: 'Копировать ссылку LAN',
    copiedLabel: 'Скопировано!',
    switchTeam: 'Сменить сторону',
    fillWithBots: 'Добить ботами до 5v5',
    startLanMatch: 'Начать матч',
    waitingHost: 'Ожидание запуска хостом...',
    leaveRoom: 'Выйти',
    lanBadge: 'LAN',
    playersOnline: 'игроков',
    connectingLan: 'Подключение к серверу...',
    botDifficultyLabel: 'Сложность ботов',
    diffEasy: 'Лёгкие',
    diffNormal: 'Средние',
    diffHard: 'Сложные',
    casesBtn: 'Кейсы и скины',
    casesTitle: 'Кейсы и инвентарь',
    tabCases: 'Магазин кейсов',
    tabInventory: 'Мои скины',
    creditsLabel: 'Кредиты',
    openCaseBtn: 'Открыть кейс',
    openingCase: 'Открытие...',
    dropPoolLabel: 'Содержимое кейса',
    equipSkinBtn: 'Надеть',
    equippedSkinBtn: 'Надето',
    unequipSkinBtn: 'Снять',
    sellSkinBtn: 'Продать',
    inventoryEmpty: 'Пока нет скинов — откройте первый кейс или заработайте кредиты в бою!',
    wonItemLabel: 'Выпал предмет!',
    openAnotherBtn: 'Открыть ещё',
    floatLabel: 'Износ',
    inspectHint: 'F Осмотр',
    selectMapLabel: 'Боевая карта',
    mapLabel: 'Карта',
    inspectDragHint: 'Тяните для вращения · Колесо — зум',
    tabCatalog: 'Все скины',
    wearLabel: 'Качество',
    ownedTag: 'Есть',
    matchSetupLabel: 'Параметры боя',
    buttonLabels: {
      fire: 'ОГОНЬ',
      jump: 'ПРЫЖ',
      crouch: 'ПРИС',
      reload: 'ЗАРЯД',
      scope: 'ПРИЦ',
      switchWeapon: 'СМЕНА',
      useBomb: 'C4',
      buy: 'МАГ',
    },
    weaponRoles: {
      usp: 'Глушитель · Точный первый выстрел',
      glock: 'Ёмкий магазин · Мобильность',
      deagle: 'Высокий урон · Пробитие брони',
      mp9: 'Высокая скорострельность · Ближний бой',
      p90: '50 патронов · Стрельба в движении',
      ak47: 'Ваншот в голову · Мощный спрей',
      m4a1: 'Стабильная отдача · Глушитель',
      awp: 'Снайперская · Один выстрел в корпус',
      knife: 'Максимальная скорость бега',
    },
  },
  en: {
    title: 'STRIKE OPS',
    subtitle: '5v5 Tactical FPS · Bomb Defusal',
    chooseSide: 'Select Faction',
    ctName: 'Counter-Terrorists',
    tName: 'Terrorists',
    ctShort: 'CT',
    tShort: 'T',
    controlScheme: 'Controls',
    modeAuto: 'Auto',
    modeTouch: 'Touch HUD',
    modeDesktop: 'Desktop',
    startMatch: 'Deploy',
    controlsHintDesktop: 'WASD Move · Shift Walk · Ctrl Crouch · LMB Fire · R Reload · B Buy · E Bomb · Esc Pause',
    controlsHintTouch: 'Left thumbstick moves · Right zone aims · Customize buttons in Pause',
    round: 'Round',
    buyPhase: 'Buy Time',
    bombPlanted: 'Bomb Planted',
    ctWin: 'Counter-Terrorists Win',
    tWin: 'Terrorists Win',
    reasonEliminated: 'All enemies eliminated',
    reasonBombExploded: 'Target destroyed by C4',
    reasonBombDefused: 'Bomb has been defused',
    reasonTimeExpired: 'Round timer expired',
    buyMenuTitle: 'Round Armory',
    close: 'Close',
    gearSection: 'Tactical Gear',
    pistolsSection: 'Pistols',
    smgsSection: 'SMGs',
    riflesSection: 'Rifles',
    kevlarHelmet: 'Kevlar + Helmet',
    defuseKit: 'Defuse Kit',
    owned: 'Equipped',
    cantAfford: 'Insufficient Funds',
    pauseTitle: 'Match Paused',
    resume: 'Resume',
    customizeHud: 'Customize Touch HUD',
    restartMatch: 'Restart Match',
    returnTitle: 'Main Menu',
    sensitivity: 'Aim Sensitivity',
    resetLayout: 'Reset Layout',
    saveLayout: 'Done',
    dragHint: 'Drag touch buttons anywhere on screen and adjust scale below',
    victory: 'Match Victory',
    defeat: 'Match Defeat',
    playAgain: 'Play Again',
    scoreboard: 'Scoreboard',
    playerCol: 'Operator',
    killsCol: 'K',
    deathsCol: 'D',
    cashCol: 'Cash',
    accuracy: 'Accuracy',
    headshotRate: 'Headshot %',
    roundsWon: 'Match Score',
    clickToAim: 'Click viewport to lock aim',
    reloading: 'Reloading',
    planting: 'Planting C4',
    defusing: 'Defusing C4',
    holdPlant: 'Hold E / C4 button on bombsite',
    holdDefuse: 'Hold E / Defuse button near C4',
    youLabel: 'You',
    wallbang: 'Wallbang',
    headshot: 'Headshot',
    c4Name: 'C4 Explosive',
    spectatingLabel: 'Spectating',
    spectateCycleHint: 'LMB / Space — cycle teammate',
    eliminatedLabel: 'Eliminated this round',
    modeSolo: 'Solo vs Bots',
    modeLan: 'Local Network (LAN)',
    callsignLabel: 'Callsign',
    createRoom: 'Host LAN Room',
    joinByCode: 'Room Code',
    roomCodePlaceholder: 'CODE',
    joinBtn: 'Join',
    activeLanRooms: 'Rooms on LAN',
    noRoomsFound: 'No active LAN rooms yet — host one',
    roomCodeLabel: 'Room Code',
    copyInviteLink: 'Copy LAN Link',
    copiedLabel: 'Copied!',
    switchTeam: 'Switch Team',
    fillWithBots: 'Fill slots with bots (5v5)',
    startLanMatch: 'Start Match',
    waitingHost: 'Waiting for host to start...',
    leaveRoom: 'Leave',
    lanBadge: 'LAN',
    playersOnline: 'players',
    connectingLan: 'Connecting to LAN server...',
    botDifficultyLabel: 'Bot Difficulty',
    diffEasy: 'Easy',
    diffNormal: 'Normal',
    diffHard: 'Hard',
    casesBtn: 'Cases & Skins',
    casesTitle: 'Weapon Cases & Armory',
    tabCases: 'Cases',
    tabInventory: 'Inventory',
    creditsLabel: 'Credits',
    openCaseBtn: 'Open Case',
    openingCase: 'Rolling...',
    dropPoolLabel: 'Case Contents',
    equipSkinBtn: 'Equip',
    equippedSkinBtn: 'Equipped',
    unequipSkinBtn: 'Unequip',
    sellSkinBtn: 'Sell',
    inventoryEmpty: 'No skins unlocked yet — open a case or earn credits in matches!',
    wonItemLabel: 'Unlocked Drop!',
    openAnotherBtn: 'Open Another',
    floatLabel: 'Wear',
    inspectHint: 'F Inspect',
    selectMapLabel: 'Combat Map',
    mapLabel: 'Map',
    inspectDragHint: 'Drag to rotate · Scroll to zoom',
    tabCatalog: 'All Skins',
    wearLabel: 'Condition',
    ownedTag: 'Owned',
    matchSetupLabel: 'Match Setup',
    buttonLabels: {
      fire: 'FIRE',
      jump: 'JUMP',
      crouch: 'CROUCH',
      reload: 'RELOAD',
      scope: 'SCOPE',
      switchWeapon: 'SWAP',
      useBomb: 'C4',
      buy: 'BUY',
    },
    weaponRoles: {
      usp: 'Suppressed · Precision first shot',
      glock: 'High capacity · High mobility',
      deagle: 'Heavy caliber · Armor piercing',
      mp9: 'Rapid fire · Close quarters',
      p90: '50-round mag · Run & gun',
      ak47: '1-tap headshot · Heavy recoil',
      m4a1: 'Controlled spray · Suppressed',
      awp: 'Bolt-action · 1-shot torso kill',
      knife: 'Maximum sprint mobility',
    },
  },
};
