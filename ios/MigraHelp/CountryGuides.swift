import Foundation

/// Step-by-step guides for the USA (New York), the UK (London), France (Paris), Türkiye (Istanbul) and the UAE (Dubai). Same content as web/src/data/countryGuides.ts.
/// Texts are Russian source strings (translation keys); only facts confirmed on official sites, no fees that change often.
extension GuideLibrary {
    static let countryNotice = "Требования и сроки меняются и зависят от гражданства и статуса. Перед подачей проверьте их на официальных сайтах. Это справочная информация, а не юридическая консультация."

    private static let usI94 = GuideLink(title: "CBP · I-94: запись о въезде", url: URL(string: "https://i94.cbp.dhs.gov/home")!)
    private static let usSSA = GuideLink(title: "Social Security Administration · SSN", url: URL(string: "https://www.ssa.gov/number-card")!)
    private static let usAddress = GuideLink(title: "USCIS · смена адреса (AR-11)", url: URL(string: "https://www.uscis.gov/addresschange")!)
    private static let usRegistration = GuideLink(title: "USCIS · регистрация иностранцев", url: URL(string: "https://www.uscis.gov/alienregistration")!)
    private static let usIDNYC = GuideLink(title: "IDNYC · городская ID-карта", url: URL(string: "https://www.nyc.gov/site/idnyc/index.page")!)
    private static let usMOIA = GuideLink(title: "NYC MOIA · бесплатная иммиграционная юридическая помощь", url: URL(string: "https://www.nyc.gov/site/immigrants/legal-resources/moia-immigration-legal-support-hotline.page")!)
    private static let usCityServices = GuideLink(title: "NYC · городские услуги для иммигрантов", url: URL(string: "https://www.nyc.gov/site/immigrants/city-services/city-services-summary.page")!)
    private static let usWorking = GuideLink(title: "USCIS · работа в США", url: URL(string: "https://www.uscis.gov/working-in-the-united-states")!)
    private static let usI9 = GuideLink(title: "USCIS · Form I-9", url: URL(string: "https://www.uscis.gov/i-9-central/complete-correct-form-i-9")!)
    private static let usEVerify = GuideLink(title: "E-Verify", url: URL(string: "https://www.e-verify.gov/")!)
    private static let usW4 = GuideLink(title: "IRS · Form W-4", url: URL(string: "https://www.irs.gov/forms-pubs/about-form-w-4")!)
    private static let usTaxResidency = GuideLink(title: "IRS · налоговое резидентство иностранцев", url: URL(string: "https://www.irs.gov/individuals/international-taxpayers/determining-an-individuals-tax-residency-status")!)
    private static let usITIN = GuideLink(title: "IRS · ITIN", url: URL(string: "https://www.irs.gov/tin/itin/individual-taxpayer-identification-number-itin")!)
    private static let usWorkerRights = GuideLink(title: "NYC DCWP · права работников", url: URL(string: "https://www.nyc.gov/site/dca/workers/workersrights/know-your-worker-rights.page")!)
    private static let usMinWage = GuideLink(title: "NY Department of Labor · минимальная оплата", url: URL(string: "https://dol.ny.gov/minimum-wage-0")!)
    private static let usTenantsAG = GuideLink(title: "Генпрокурор штата Нью-Йорк · права арендаторов", url: URL(string: "https://ag.ny.gov/publications/residential-tenants-rights-guide")!)
    private static let usHCRLeases = GuideLink(title: "NYS HCR · аренда и залог", url: URL(string: "https://hcr.ny.gov/leases")!)
    private static let usHCRTenants = GuideLink(title: "NYS HCR · rent-stabilized квартиры", url: URL(string: "https://hcr.ny.gov/tenant-resources")!)
    private static let usFARE = GuideLink(title: "NYC DCWP · FARE Act о комиссии брокера", url: URL(string: "https://www.nyc.gov/site/dca/about/FAQ-Broker-Fees.page")!)
    private static let usHousingConnect = GuideLink(title: "NYC HPD · Housing Connect: доступное жильё", url: URL(string: "https://www.nyc.gov/site/hpd/services-and-information/housing-connect-rentals.page")!)
    private static let usHeat = GuideLink(title: "NYC HPD · отопление и горячая вода", url: URL(string: "https://www.nyc.gov/site/hpd/services-and-information/heat-and-hot-water-information.page")!)
    private static let usNYSOH = GuideLink(title: "NY State of Health · медстраховка", url: URL(string: "https://info.nystateofhealth.ny.gov/")!)
    private static let usImmigrantHealth = GuideLink(title: "NYC Health · медицина для иммигрантов", url: URL(string: "https://www.nyc.gov/site/immigrants/city-services/health-services.page")!)
    private static let usNYCCare = GuideLink(title: "NYC Care", url: URL(string: "https://www.nyccare.nyc/")!)
    private static let usImmigrantFamilies = GuideLink(title: "NYC Public Schools · семьям иммигрантов", url: URL(string: "https://www.schools.nyc.gov/school-life/school-environment/immigrant-families")!)
    private static let usFamilyWelcome = GuideLink(title: "NYC Public Schools · Family Welcome Centers", url: URL(string: "https://www.schools.nyc.gov/enrollment/enrollment-help/family-welcome-centers")!)
    private static let us3K = GuideLink(title: "NYC Public Schools · 3-K", url: URL(string: "https://www.schools.nyc.gov/enrollment/enroll-grade-by-grade/3k")!)
    private static let usPreK = GuideLink(title: "NYC Public Schools · Pre-K", url: URL(string: "https://www.schools.nyc.gov/enrollment/enroll-grade-by-grade/pre-k")!)
    private static let usDMVForeign = GuideLink(title: "NY DMV · водители из других стран", url: URL(string: "https://dmv.ny.gov/driver-license/drivers-from-other-countries")!)
    private static let usDMVMoving = GuideLink(title: "NY DMV · переезд в штат Нью-Йорк", url: URL(string: "https://dmv.ny.gov/more-info/moving-to-or-from-new-york-state")!)
    private static let usDMVPermit = GuideLink(title: "NY DMV · learner permit", url: URL(string: "https://dmv.ny.gov/driver-license/get-learner-permit")!)
    private static let usGreenLight = GuideLink(title: "NY DMV · Green Light Law", url: URL(string: "https://dmv.ny.gov/driver-license/driver-licenses-and-the-green-light-law")!)
    private static let usI539 = GuideLink(title: "USCIS · Form I-539", url: URL(string: "https://www.uscis.gov/i-539")!)
    private static let usGreenCard = GuideLink(title: "USCIS · основания для Green Card", url: URL(string: "https://www.uscis.gov/green-card/green-card-eligibility-categories")!)
    private static let usI90 = GuideLink(title: "USCIS · замена Green Card (I-90)", url: URL(string: "https://www.uscis.gov/green-card/after-we-grant-your-green-card/replace-your-green-card")!)
    private static let usI751 = GuideLink(title: "USCIS · Form I-751", url: URL(string: "https://www.uscis.gov/i-751")!)
    private static let usN400 = GuideLink(title: "USCIS · натурализация (N-400)", url: URL(string: "https://www.uscis.gov/n-400")!)
    private static let usScams = GuideLink(title: "USCIS · как избежать мошенничества", url: URL(string: "https://www.uscis.gov/avoid-scams/common-scams")!)
    private static let us311 = GuideLink(title: "NYC 311", url: URL(string: "https://portal.311.nyc.gov/")!)
    private static let us988 = GuideLink(title: "988 Suicide & Crisis Lifeline", url: URL(string: "https://988lifeline.org/")!)
    private static let usPoison = GuideLink(title: "NYC Poison Control Center", url: URL(string: "https://www.nyc.gov/site/doh/health/health-topics/poison-control.page")!)
    private static let ukEVisa = GuideLink(title: "GOV.UK · eVisa", url: URL(string: "https://www.gov.uk/evisa")!)
    private static let ukUKVIAccount = GuideLink(title: "GOV.UK · создать UKVI account", url: URL(string: "https://www.gov.uk/evisa/set-up-ukvi-account")!)
    private static let ukShareCode = GuideLink(title: "GOV.UK · eVisa и share code", url: URL(string: "https://www.gov.uk/evisa/view-evisa-get-share-code-prove-immigration-status")!)
    private static let ukBRP = GuideLink(title: "GOV.UK · BRP заменены на eVisa", url: URL(string: "https://www.gov.uk/biometric-residence-permits")!)
    private static let ukNI = GuideLink(title: "GOV.UK · National Insurance number", url: URL(string: "https://www.gov.uk/apply-national-insurance-number")!)
    private static let ukGP = GuideLink(title: "NHS · регистрация у GP", url: URL(string: "https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/")!)
    private static let ukCouncilTax = GuideLink(title: "GOV.UK · Council Tax", url: URL(string: "https://www.gov.uk/council-tax")!)
    private static let ukCouncil = GuideLink(title: "GOV.UK · найти свой council", url: URL(string: "https://www.gov.uk/find-local-council")!)
    private static let ukIHS = GuideLink(title: "GOV.UK · медицинский сбор IHS и NHS", url: URL(string: "https://www.gov.uk/healthcare-immigration-application")!)
    private static let ukTfL = GuideLink(title: "TfL · транспорт Лондона", url: URL(string: "https://tfl.gov.uk/plan-a-journey/")!)
    private static let ukRightToWork = GuideLink(title: "GOV.UK · подтвердить право на работу", url: URL(string: "https://www.gov.uk/prove-right-to-work")!)
    private static let ukTaxCodes = GuideLink(title: "GOV.UK · налоговые коды", url: URL(string: "https://www.gov.uk/tax-codes")!)
    private static let ukStarter = GuideLink(title: "GOV.UK · starter checklist", url: URL(string: "https://www.gov.uk/guidance/starter-checklist-for-paye")!)
    private static let ukPayslips = GuideLink(title: "GOV.UK · расчётные листы", url: URL(string: "https://www.gov.uk/payslips")!)
    private static let ukMinWage = GuideLink(title: "GOV.UK · минимальная оплата труда", url: URL(string: "https://www.gov.uk/national-minimum-wage-rates")!)
    private static let ukSelfAssessment = GuideLink(title: "GOV.UK · сроки Self Assessment", url: URL(string: "https://www.gov.uk/self-assessment-tax-returns/deadlines")!)
    private static let ukSponsors = GuideLink(title: "GOV.UK · реестр лицензированных спонсоров", url: URL(string: "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers")!)
    private static let ukRightToRent = GuideLink(title: "GOV.UK · подтвердить право на аренду", url: URL(string: "https://www.gov.uk/prove-right-to-rent")!)
    private static let ukDeposit = GuideLink(title: "GOV.UK · защита депозита", url: URL(string: "https://www.gov.uk/tenancy-deposit-protection")!)
    private static let ukPeriodic = GuideLink(title: "GOV.UK · бессрочная аренда: гид для арендаторов", url: URL(string: "https://www.gov.uk/assured-periodic-tenancies-tenants")!)
    private static let ukTenantFees = GuideLink(title: "GOV.UK · Tenant Fees Act", url: URL(string: "https://www.gov.uk/government/collections/tenant-fees-act")!)
    private static let ukEvictions = GuideLink(title: "GOV.UK · выселение из частного жилья", url: URL(string: "https://www.gov.uk/private-renting-evictions")!)
    private static let uk111 = GuideLink(title: "NHS 111", url: URL(string: "https://www.nhs.uk/nhs-services/urgent-and-emergency-care-services/when-to-use-111/")!)
    private static let ukPrescriptions = GuideLink(title: "NHSBSA · оплата рецептов", url: URL(string: "https://www.nhsbsa.nhs.uk/help-nhs-prescription-costs")!)
    private static let ukDental = GuideLink(title: "NHS · помощь с оплатой стоматолога", url: URL(string: "https://www.nhs.uk/nhs-services/dentists/get-help-with-dental-costs/")!)
    private static let ukAdmissions = GuideLink(title: "GOV.UK · запись в школу", url: URL(string: "https://www.gov.uk/schools-admissions")!)
    private static let ukSchoolAge = GuideLink(title: "GOV.UK · возраст начала школы", url: URL(string: "https://www.gov.uk/schools-admissions/school-starting-age")!)
    private static let ukMeals = GuideLink(title: "GOV.UK · бесплатное школьное питание", url: URL(string: "https://www.gov.uk/apply-free-school-meals")!)
    private static let ukChildcare = GuideLink(title: "GOV.UK · 30 часов бесплатного ухода за детьми", url: URL(string: "https://www.gov.uk/free-childcare-if-working")!)
    private static let ukChildcare34 = GuideLink(title: "GOV.UK · бесплатный уход для детей 3–4 лет", url: URL(string: "https://www.gov.uk/help-with-childcare-costs/free-childcare-and-education-for-3-to-4-year-olds")!)
    private static let ukDrivingNonGB = GuideLink(title: "GOV.UK · вождение с иностранными правами", url: URL(string: "https://www.gov.uk/driving-nongb-licence")!)
    private static let ukExchangeLicence = GuideLink(title: "GOV.UK · обмен иностранных прав", url: URL(string: "https://www.gov.uk/exchange-foreign-driving-licence")!)
    private static let ukProvisional = GuideLink(title: "GOV.UK · provisional licence", url: URL(string: "https://www.gov.uk/apply-first-provisional-driving-licence")!)
    private static let ukILR = GuideLink(title: "GOV.UK · Indefinite Leave to Remain", url: URL(string: "https://www.gov.uk/indefinite-leave-to-remain")!)
    private static let ukILRSkilled = GuideLink(title: "GOV.UK · ILR для Skilled Worker", url: URL(string: "https://www.gov.uk/indefinite-leave-to-remain-tier-2-t2-skilled-worker-visa")!)
    private static let ukLifeTest = GuideLink(title: "GOV.UK · Life in the UK Test", url: URL(string: "https://www.gov.uk/life-in-the-uk-test")!)
    private static let ukEarnedSettlement = GuideLink(title: "GOV.UK · реформа earned settlement", url: URL(string: "https://www.gov.uk/government/consultations/earned-settlement")!)
    private static let ukUpdateUKVI = GuideLink(title: "GOV.UK · обновить данные в UKVI account", url: URL(string: "https://www.gov.uk/update-uk-visas-immigration-account-details")!)
    private static let ukCitizenship = GuideLink(title: "GOV.UK · гражданство после ILR", url: URL(string: "https://www.gov.uk/apply-citizenship-indefinite-leave-to-remain")!)
    private static let ukEmergencyNumbers = GuideLink(title: "GOV.UK · 999 и 112", url: URL(string: "https://www.gov.uk/guidance/999-and-112-the-uks-national-emergency-numbers")!)
    private static let ukPolice = GuideLink(title: "GOV.UK · связаться с полицией", url: URL(string: "https://www.gov.uk/contact-police")!)
    private static let ukSamaritans = GuideLink(title: "Samaritans", url: URL(string: "https://www.samaritans.org/how-we-can-help/contact-samaritan/")!)
    private static let frVLSTS = GuideLink(title: "Service-Public · валидация VLS-TS", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F16162")!)
    private static let frANEF = GuideLink(title: "ANEF · онлайн-услуги для иностранцев", url: URL(string: "https://administration-etrangers-en-france.interieur.gouv.fr/particuliers/#/")!)
    private static let frTimbre = GuideLink(title: "Service-Public · электронная гербовая марка", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F33071")!)
    private static let frCIR = GuideLink(title: "Service-Public · республиканский договор об интеграции (CIR)", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F17048")!)
    private static let frPUMa = GuideLink(title: "Service-Public · медстраховка PUMa для иностранцев", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F12859")!)
    private static let frAmeli = GuideLink(title: "Assurance Maladie · PUMa", url: URL(string: "https://www.ameli.fr/assure/droits-demarches/principes/protection-universelle-maladie")!)
    private static let frBankRight = GuideLink(title: "Service-Public · право на банковский счёт", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2417")!)
    private static let frAPL = GuideLink(title: "Service-Public · жилищное пособие APL", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F12006")!)
    private static let frCAF = GuideLink(title: "CAF", url: URL(string: "https://www.caf.fr/")!)
    private static let frRATP = GuideLink(title: "RATP", url: URL(string: "https://www.ratp.fr/en/itineraires")!)
    private static let frWorkCheck = GuideLink(title: "Service-Public · проверка ВНЖ работодателем", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2728")!)
    private static let frPayslip = GuideLink(title: "Service-Public · расчётный лист", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F559")!)
    private static let frSMIC = GuideLink(title: "Service-Public · SMIC", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2300")!)
    private static let frPAS = GuideLink(title: "Service-Public · налог у источника: обязанности работодателя", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F34732")!)
    private static let frTaxReturn = GuideLink(title: "Service-Public · ежегодная декларация о доходах", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F358")!)
    private static let frFirstReturn = GuideLink(title: "Service-Public · первая декларация о доходах", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F369")!)
    private static let frFranceTravail = GuideLink(title: "France Travail", url: URL(string: "https://www.francetravail.fr/")!)
    private static let frRentDocs = GuideLink(title: "Service-Public · документы для арендодателя", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F1169")!)
    private static let frDeposit = GuideLink(title: "Service-Public · залог при аренде", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F31269")!)
    private static let frRentControl = GuideLink(title: "Service-Public · ограничение арендной платы", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F34407")!)
    private static let frParisRentControl = GuideLink(title: "Paris.fr · ограничение арендной платы в Париже", url: URL(string: "https://www.paris.fr/pages/l-encadrement-des-loyers-parisiens-en-vigueur-le-1er-aout-2712")!)
    private static let frVisale = GuideLink(title: "Service-Public · гарантия Visale", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F33453")!)
    private static let frInsurance = GuideLink(title: "Service-Public · страхование жилья арендатором", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F31300")!)
    private static let frWinter = GuideLink(title: "Service-Public · зимний мораторий на выселения", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F34736")!)
    private static let frC2S = GuideLink(title: "Service-Public · Complémentaire santé solidaire", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F10027")!)
    private static let frAME = GuideLink(title: "Service-Public · AME", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F3079")!)
    private static let frSchoolDuty = GuideLink(title: "Service-Public · обязательное обучение", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F1898")!)
    private static let frSchoolAbroad = GuideLink(title: "Service-Public · школа для ребёнка из-за рубежа", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F1866")!)
    private static let frLicence = GuideLink(title: "Service-Public · обмен иностранных прав", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F1460")!)
    private static let frANTS = GuideLink(title: "France Titres (ANTS)", url: URL(string: "https://ants.gouv.fr/")!)
    private static let frRenewal = GuideLink(title: "Service-Public · карта резидента и продление", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F17359")!)
    private static let frLanguage = GuideLink(title: "Service-Public · уровень французского и гражданский экзамен", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F34501")!)
    private static let frProlongation = GuideLink(title: "Service-Public · подтверждение продления рассмотрения", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F36206")!)
    private static let frNaturalisation = GuideLink(title: "Service-Public · натурализация", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2213")!)
    private static let frStayCards = GuideLink(title: "Service-Public · виды на жительство", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/N110")!)
    private static let frEmergencyNumbers = GuideLink(title: "Service-Public · номера экстренных служб", url: URL(string: "https://www.service-public.gouv.fr/particuliers/vosdroits/F33954")!)
    private static let fr3114 = GuideLink(title: "3114 · профилактика суицида", url: URL(string: "https://www.3114.fr/")!)
    private static let trGoc = GuideLink(title: "Göç İdaresi · миграционная служба", url: URL(string: "https://www.goc.gov.tr/")!)
    private static let trEIkamet = GuideLink(title: "e-İkamet · заявление на ВНЖ", url: URL(string: "https://e-ikamet.goc.gov.tr/")!)
    private static let trLaw6458 = GuideLink(title: "Закон 6458 об иностранцах", url: URL(string: "https://www.mevzuat.gov.tr/mevzuatmetin/1.5.6458.pdf")!)
    private static let trNonCitizens = GuideLink(title: "e-Devlet · для иностранцев", url: URL(string: "https://www.turkiye.gov.tr/non-citizens")!)
    private static let trImmigrationGuide = GuideLink(title: "e-Devlet · гид по иммиграции", url: URL(string: "https://www.turkiye.gov.tr/immigration-guide")!)
    private static let trVisa = GuideLink(title: "МИД Турции · визы", url: URL(string: "https://www.mfa.gov.tr/visa-information-for-foreigners.en.mfa")!)
    private static let trEVisa = GuideLink(title: "e-Visa Турции", url: URL(string: "https://www.evisa.gov.tr/")!)
    private static let trIMEI = GuideLink(title: "BTK · регистрация телефона", url: URL(string: "https://tuketici.btk.gov.tr/merkezi-cihaz-kayit-sistemi")!)
    private static let trIMEIRegister = GuideLink(title: "e-Devlet · регистрация IMEI", url: URL(string: "https://www.turkiye.gov.tr/btk-imei-kaydet")!)
    private static let trIMEIFee = GuideLink(title: "GİB · оплата сбора за телефон", url: URL(string: "https://dijital.gib.gov.tr/hizliOdemeler/cepTelefonuHarciOdeme")!)
    private static let trTaxNumber = GuideLink(title: "GİB · налоговый номер для иностранцев", url: URL(string: "https://dijital.gib.gov.tr/foreigners/kimlikNoBasvuru")!)
    private static let trWorkPermit = GuideLink(title: "e-Devlet · разрешение на работу e-İzin", url: URL(string: "https://www.turkiye.gov.tr/csgb-yabancilarin-calisma-izinleri-otomasyon-sistemi")!)
    private static let trCSGB = GuideLink(title: "Министерство труда Турции", url: URL(string: "https://www.csgb.gov.tr/")!)
    private static let trSGKScope = GuideLink(title: "SGK · кто застрахован", url: URL(string: "https://www.sgk.gov.tr/content/post/C72966F7-2801-41D8-811A-8C6471EC2DAB/Sigortalilik-Kapsami-2022-09-12-01-50-48")!)
    private static let trGSS = GuideLink(title: "SGK · общее медстрахование GSS", url: URL(string: "https://www.sgk.gov.tr/Content/Post/742c02df-68e1-422c-a387-fa2e4326b015/Genel-Saglik-Sigortasi-nedir-2023-01-25-11-25-46")!)
    private static let trGIB = GuideLink(title: "GİB · налоговая служба", url: URL(string: "https://www.gib.gov.tr/")!)
    private static let trIskur = GuideLink(title: "İŞKUR · служба занятости", url: URL(string: "https://www.iskur.gov.tr/")!)
    private static let trDASK = GuideLink(title: "DASK · страхование от землетрясений", url: URL(string: "https://www.dask.gov.tr/tr/sss")!)
    private static let trAssembly = GuideLink(title: "e-Devlet · пункты сбора AFAD", url: URL(string: "https://www.turkiye.gov.tr/afet-ve-acil-durum-yonetimi-acil-toplanma-alani-sorgulama")!)
    private static let trSaglik = GuideLink(title: "Минздрав Турции", url: URL(string: "https://www.saglik.gov.tr/")!)
    private static let trENabiz = GuideLink(title: "e-Nabız · медкарта", url: URL(string: "https://enabiz.gov.tr/")!)
    private static let trMEB = GuideLink(title: "МЕВ · Министерство образования", url: URL(string: "https://www.meb.gov.tr/")!)
    private static let trIstanbulMEB = GuideLink(title: "Управление образования Стамбула", url: URL(string: "https://istanbul.meb.gov.tr/")!)
    private static let trYOK = GuideLink(title: "YÖK · высшее образование", url: URL(string: "https://www.yok.gov.tr/")!)
    private static let trNVI = GuideLink(title: "NVİ · ЗАГС и водительские права", url: URL(string: "https://www.nvi.gov.tr/")!)
    private static let trIETT = GuideLink(title: "İETT · транспорт Стамбула", url: URL(string: "https://www.iett.istanbul/")!)
    private static let tr112 = GuideLink(title: "112 · экстренный вызов", url: URL(string: "https://www.112.gov.tr/")!)
    private static let trAFAD = GuideLink(title: "AFAD · чрезвычайные ситуации", url: URL(string: "https://www.afad.gov.tr/")!)
    private static let aeVisaTypes = GuideLink(title: "u.ae · виды виз и резидентства", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas")!)
    private static let aeWorkVisa = GuideLink(title: "u.ae · рабочая виза", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas/residence-visa-for-working-in-the-uae")!)
    private static let aeResidenceRules = GuideLink(title: "u.ae · общие правила резидентской визы", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/Visa-information/general-provisions-for-the-residence-visa")!)
    private static let aeICPFaq = GuideLink(title: "ICP · вопросы и ответы", url: URL(string: "https://icp.gov.ae/en/faq/")!)
    private static let aeEmiratesID = GuideLink(title: "u.ae · Emirates ID", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/emirates-id")!)
    private static let aeMedical = GuideLink(title: "u.ae · медосмотр для резидентской визы", url: URL(string: "https://u.ae/en/information-and-services/health-and-fitness/Health-and-travel/health-conditions-for-uae-residence-visa")!)
    private static let aeFitnessCentres = GuideLink(title: "Dubai Health · центры медосмотра", url: URL(string: "https://dubaihealth.ae/medical-fitness-centers")!)
    private static let aeGDRFA = GuideLink(title: "GDRFA Dubai", url: URL(string: "https://gdrfad.gov.ae/")!)
    private static let aeFines = GuideLink(title: "GDRFA · проверка штрафов", url: URL(string: "https://www.gdrfad.gov.ae/en/fines-inquiry-service")!)
    private static let aeFamilyVisa = GuideLink(title: "u.ae · виза для семьи", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas/Residence-visa/residence-visa-for-family-members")!)
    private static let aeGolden = GuideLink(title: "u.ae · Golden Visa", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas/golden-visa")!)
    private static let aeGreen = GuideLink(title: "u.ae · Green Visa", url: URL(string: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas/Investor-visa/Green-visa")!)
    private static let aeWorkPermits = GuideLink(title: "u.ae · разрешения на работу", url: URL(string: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/work-permits")!)
    private static let aeContracts = GuideLink(title: "u.ae · трудовые договоры", url: URL(string: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/employment-contracts-duration-and-models-in-the-private-sector")!)
    private static let aeWages = GuideLink(title: "u.ae · выплата зарплаты и WPS", url: URL(string: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/payment-of-wages")!)
    private static let aeGratuity = GuideLink(title: "u.ae · выплата при увольнении", url: URL(string: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/end-of-service-benefits-for-employees-in-the-private-sector")!)
    private static let aeILOE = GuideLink(title: "u.ae · страхование от потери работы", url: URL(string: "https://u.ae/en/information-and-services/jobs/Workplace-regulations/insurance/unemployment-insurance-scheme")!)
    private static let aeLabourDispute = GuideLink(title: "u.ae · трудовые споры", url: URL(string: "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/labour-dispute")!)
    private static let aeTax = GuideLink(title: "u.ae · налоги", url: URL(string: "https://u.ae/en/information-and-services/finance-and-investment/taxation")!)
    private static let aeEjari = GuideLink(title: "DLD · регистрация договора аренды (Ejari)", url: URL(string: "https://dubailand.gov.ae/en/eservices/register-renew-tenancy-contract/")!)
    private static let aeLeasing = GuideLink(title: "u.ae · аренда жилья", url: URL(string: "https://u.ae/en/information-and-services/moving-to-the-uae/leasing-a-property-in-the-uae")!)
    private static let aeUtilities = GuideLink(title: "u.ae · коммунальные услуги", url: URL(string: "https://u.ae/en/information-and-services/housing/public-utilities")!)
    private static let aeHealthInsurance = GuideLink(title: "u.ae · медицинская страховка", url: URL(string: "https://u.ae/en/information-and-services/health-and-fitness/Healthcare-access-and-insurance/getting-a-health-insurance")!)
    private static let aeKHDARole = GuideLink(title: "u.ae · кто регулирует школы", url: URL(string: "https://u.ae/en/information-and-services/education/school-education-k-12/regulatory-authorities-of-k-12-education")!)
    private static let aePrivateSchools = GuideLink(title: "u.ae · частные школы", url: URL(string: "https://u.ae/en/information-and-services/education/school-education-k-12/private-schools-in-the-uae")!)
    private static let aePublicSchools = GuideLink(title: "u.ae · приём в государственные школы", url: URL(string: "https://u.ae/en/information-and-services/education/school-education-k-12/admission-to-uae-government-schools")!)
    private static let aeLicence = GuideLink(title: "u.ae · водительские права", url: URL(string: "https://u.ae/en/information-and-services/transportation/Driving-and-licensing/get-a-driving-licence")!)
    private static let aeLicenceExchange = GuideLink(title: "RTA · обмен иностранных прав", url: URL(string: "https://www.rta.ae/wps/portal/rta/ae/home/rta-services/service-details?serviceId=121")!)
    private static let aeNol = GuideLink(title: "RTA · карты nol", url: URL(string: "https://www.rta.ae/wps/portal/rta/ae/public-transport/Nol-Home")!)
    private static let aeEmergencyNumbers = GuideLink(title: "u.ae · экстренные номера", url: URL(string: "https://u.ae/en/information-and-services/justice-safety-and-the-law/Safety/handling-emergencies")!)
    private static let aeBanking = GuideLink(title: "u.ae · банки в ОАЭ", url: URL(string: "https://u.ae/en/information-and-services/finance-and-investment/banking-in-uae")!)

    static let usFirst30 = Guide(
        id: "us.first30", theme: .city, symbol: "calendar.badge.checkmark",
        title: "США: первые 30 дней",
        summary: "I-94, SSN, адрес для USCIS, IDNYC, банк, связь и медстраховка в Нью-Йорке.",
        steps: [
            GuideStep(id: "i94", title: "Проверьте запись I-94",
                      detail: "На сайте CBP найдите свою последнюю запись I-94: класс допуска и дату Admit Until. Разрешённый срок пребывания определяется записью о допуске, а не сроком визы. Если данные неверны, обратитесь в CBP."),
            GuideStep(id: "ssn", title: "Оформите Social Security number, если имеете право работать",
                      detail: "Право на SSN зависит от статуса: как правило, номер выдают иностранцам с разрешением на работу. Если права на работу нет, для налогов существует ITIN. Порядок подачи, сроки и список документов уточните на ssa.gov.",
                      checklist: ["Паспорт", "Документ о статусе (I-94, Green Card или EAD)", "Подтверждение права на работу, если требуется"]),
            GuideStep(id: "address", title: "Сообщите USCIS свой адрес",
                      detail: "Иностранцы обязаны сообщать USCIS о смене адреса в течение 10 дней после переезда — онлайн в аккаунте USCIS или формой AR-11. Смена адреса на почте USPS не обновляет его в USCIS. Исключения есть для отдельных категорий (например, визы A и G)."),
            GuideStep(id: "registration", title: "Проверьте, считаетесь ли вы зарегистрированным",
                      detail: "Иностранцы от 14 лет, пробывшие в США 30 дней и более, должны быть зарегистрированы. Обладатели I-94, Green Card, EAD и въехавшие по визе Госдепартамента уже считаются зарегистрированными. Остальным нужна онлайн-форма G-325R. Взрослые должны иметь при себе подтверждение регистрации."),
            GuideStep(id: "idnyc", title: "Получите IDNYC",
                      detail: "IDNYC — городская ID-карта для жителей Нью-Йорка от 10 лет независимо от иммиграционного статуса. Нужны документы, подтверждающие личность и проживание в городе (по системе баллов). Условия оплаты проверьте на сайте IDNYC перед записью."),
            GuideStep(id: "bank", title: "Откройте банковский счёт и подключите связь",
                      detail: "Требования банков к документам различаются: одни принимают паспорт и ITIN, другие просят SSN. Уточните список в выбранном банке. Американский номер телефона понадобится для банка, работы и госуслуг."),
            GuideStep(id: "health", title: "Оформите медицинскую страховку",
                      detail: "Варианты зависят от статуса и дохода: страховка от работодателя, NY State of Health или NYC Care для тех, кто не может получить или оплатить страховку. Подробнее — в гиде «США: медицина и страховка»."),
            GuideStep(id: "help", title: "Сохраните городские контакты",
                      detail: "311 — справочная служба Нью-Йорка по городским услугам. Бесплатная иммиграционная юридическая линия MOIA: 800-354-0365 (или 311, скажите «Immigration Legal»)."),
        ],
        links: [usI94, usSSA, usAddress, usRegistration, usIDNYC, usCityServices],
        notice: countryNotice)

    static let usWork = Guide(
        id: "us.work", theme: .work, symbol: "briefcase.fill",
        title: "США: работа и налоги",
        summary: "Право на работу, форма I-9, E-Verify, удержание налогов W-4 и ежегодная декларация.",
        steps: [
            GuideStep(id: "authorization", title: "Проверьте право на работу по своему статусу",
                      detail: "Право работать зависит от иммиграционной категории. Одним статусам работа разрешена у конкретного работодателя, другим нужен EAD (форма I-765), третьим работа запрещена. Сверьте условия на uscis.gov до начала работы."),
            GuideStep(id: "i9", title: "Заполните форму I-9",
                      detail: "Работник заполняет раздел 1 формы I-9 не позднее первого рабочего дня. Работодатель в течение 3 рабочих дней проверяет оригиналы документов, подтверждающих личность и право на работу. Документы из списка выбираете вы, а не работодатель.",
                      checklist: ["Паспорт с I-94 или Green Card", "EAD, если ваш статус его требует", "SSN, если уже получен"]),
            GuideStep(id: "everify", title: "Узнайте про E-Verify",
                      detail: "Работодатели, участвующие в E-Verify, дополнительно сверяют данные формы I-9 с государственными базами. В этом случае работник обязательно указывает SSN в разделе 1."),
            GuideStep(id: "w4", title: "Заполните W-4 и форму штата",
                      detail: "Форма W-4 определяет, сколько федерального подоходного налога удерживается из зарплаты. Для налога штата Нью-Йорк работодатель попросит форму IT-2104. Проверяйте удержания в каждом расчётном листе."),
            GuideStep(id: "residency", title: "Определите налоговое резидентство",
                      detail: "Для налогов иностранец считается резидентом по тесту Green Card или тесту существенного присутствия (substantial presence). От этого зависит форма декларации: 1040 для резидентов или 1040-NR для нерезидентов."),
            GuideStep(id: "filing", title: "Подайте ежегодную декларацию",
                      detail: "Декларация подаётся за календарный год, обычно до середины апреля следующего года — точную дату проверьте на irs.gov. Если вы не можете получить SSN, но обязаны отчитываться, оформите ITIN по форме W-7."),
            GuideStep(id: "rights", title: "Знайте свои трудовые права",
                      detail: "В Нью-Йорке действуют минимальная оплата труда, оплачиваемые больничные и защита от кражи зарплаты. Жалобы принимает городское Department of Consumer and Worker Protection. Не платите за трудоустройство и проверяйте работодателя."),
        ],
        links: [usWorking, usI9, usEVerify, usW4, usTaxResidency, usITIN, usWorkerRights, usMinWage],
        notice: countryNotice)

    static let usHousing = Guide(
        id: "us.housing", theme: .budget, symbol: "house.fill",
        title: "США: жильё в Нью-Йорке",
        summary: "Поиск квартиры, депозит, комиссия брокера, права арендатора и защита от мошенников.",
        steps: [
            GuideStep(id: "search", title: "Ищите жильё и проверяйте лотереи доступного жилья",
                      detail: "Помимо рынка аренды в Нью-Йорке есть лотереи доступного жилья через NYC Housing Connect. Условия участия зависят от дохода и состава семьи; можно подписаться на уведомления о новых лотереях."),
            GuideStep(id: "fees", title: "Знайте ограничения на платежи",
                      detail: "В штате Нью-Йорк залог не может превышать месячную арендную плату, а за проверку кредитной истории до подписания договора можно взять не больше $20. С 11 июня 2025 года по закону FARE Act брокер, представляющий арендодателя, не вправе брать комиссию с арендатора."),
            GuideStep(id: "lease", title: "Внимательно прочитайте договор",
                      detail: "Проверьте срок аренды, сумму, порядок продления, кто платит за коммунальные услуги и правила субаренды. Уточните, не является ли квартира rent-stabilized — тогда рост платы ограничен, а историю арендной платы можно запросить в NYS HCR."),
            GuideStep(id: "deposit", title: "Зафиксируйте состояние квартиры",
                      detail: "При заезде сфотографируйте квартиру и сохраните переписку. В квартирах без регулирования аренды арендодатель обязан вернуть залог в течение 14 дней после выезда или прислать перечень удержаний с их стоимостью."),
            GuideStep(id: "repairs", title: "Требуйте ремонта и отопления",
                      detail: "С 1 октября по 31 мая арендодатель обязан обеспечивать отопление, горячую воду — круглый год. Сначала сообщите арендодателю; если он не реагирует, пожалуйтесь через 311 (можно анонимно)."),
            GuideStep(id: "scams", title: "Не попадитесь мошенникам",
                      detail: "Не переводите деньги до осмотра квартиры и подписания договора, не платите подарочными картами или переводом через мессенджер. Проверьте, что арендодатель или брокер действительно связан с квартирой."),
        ],
        links: [usTenantsAG, usHCRLeases, usFARE, usHCRTenants, usHousingConnect, usHeat, us311],
        notice: countryNotice)

    static let usHealth = Guide(
        id: "us.health", theme: .health, symbol: "stethoscope",
        title: "США: медицина и страховка",
        summary: "Как получить медстраховку в Нью-Йорке и куда обращаться за помощью, если её нет.",
        steps: [
            GuideStep(id: "employer", title: "Узнайте о страховке от работодателя",
                      detail: "Многие работодатели предлагают медстраховку. Сравните ежемесячный взнос, франшизу (deductible) и список врачей в сети страховщика."),
            GuideStep(id: "marketplace", title: "Проверьте NY State of Health",
                      detail: "NY State of Health — официальный рынок медстраховок штата. Право на программы зависит от статуса, дохода и состава семьи. После переезда в штат обычно открывается особый период регистрации — сроки проверьте на сайте."),
            GuideStep(id: "nyccare", title: "Если страховки нет — NYC Care",
                      detail: "NYC Care — программа больниц NYC Health + Hospitals для жителей города, которые не могут получить или оплатить страховку, независимо от иммиграционного статуса. Плата зависит от дохода. Телефон: 646-692-2273."),
            GuideStep(id: "doctor", title: "Выберите врача первичной помощи",
                      detail: "Терапевт (primary care physician) ведёт вас, назначает анализы и направляет к специалистам. Проверьте, что врач входит в сеть вашей страховки."),
            GuideStep(id: "urgent", title: "Различайте неотложную и экстренную помощь",
                      detail: "При угрозе жизни звоните 911 или идите в отделение неотложной помощи (ER). При лёгких травмах и простуде обычно быстрее и дешевле urgent care. Сохраните счета и уточняйте покрытие у страховщика."),
            GuideStep(id: "mental", title: "Психологическая помощь",
                      detail: "Линия 988 — круглосуточная помощь в кризисе: звонок, SMS или чат."),
        ],
        links: [usNYSOH, usNYCCare, usImmigrantHealth, us988],
        notice: countryNotice)

    static let usSchool = Guide(
        id: "us.school", theme: .family, symbol: "graduationcap.fill",
        title: "США: дети и школа",
        summary: "Запись в государственную школу Нью-Йорка, 3-K и Pre-K, поддержка изучения английского.",
        steps: [
            GuideStep(id: "right", title: "Знайте право на бесплатную школу",
                      detail: "Каждый ребёнок в Нью-Йорке имеет право на бесплатное образование в государственной школе независимо от иммиграционного статуса. Сотрудники школ не спрашивают о статусе семьи."),
            GuideStep(id: "enroll", title: "Запишите ребёнка через Family Welcome Center",
                      detail: "Новоприбывшие семьи записывают детей в школу через Family Welcome Centers. Там помогут подобрать школу и оформить документы.",
                      checklist: ["Документ, подтверждающий возраст ребёнка (свидетельство о рождении или паспорт)", "Подтверждение адреса в Нью-Йорке", "Сведения о прививках", "Школьные документы из прежней страны, если есть"]),
            GuideStep(id: "early", title: "Подайте заявку в 3-K и Pre-K",
                      detail: "Программы 3-K и Pre-K для детей 3 и 4 лет, живущих в Нью-Йорке, в основном бесплатны (места с продлённым днём — по доходу семьи). Право определяется годом рождения; заявки принимаются в установленный период — сроки на сайте NYC Public Schools."),
            GuideStep(id: "english", title: "Попросите поддержку по английскому",
                      detail: "Учеников, для которых английский не родной, тестируют и предлагают программы изучения английского или двуязычное обучение."),
            GuideStep(id: "vaccines", title: "Подготовьте прививки",
                      detail: "Для посещения школы штат Нью-Йорк требует обязательные прививки. Если записи о вакцинации нет, обратитесь к врачу заранее."),
        ],
        links: [usImmigrantFamilies, usFamilyWelcome, us3K, usPreK],
        notice: countryNotice)

    static let usDriving = Guide(
        id: "us.driving", theme: .auto, symbol: "car.fill",
        title: "США: водительские права",
        summary: "Можно ли ездить с иностранными правами и как получить права штата Нью-Йорк.",
        steps: [
            GuideStep(id: "visitor", title: "Гостям можно ездить с действующими иностранными правами",
                      detail: "Пока вы не стали жителем штата, в Нью-Йорке можно ездить с действующими правами другой страны."),
            GuideStep(id: "resident", title: "Жителям нужны права штата в течение 30 дней",
                      detail: "Если вы переехали в штат Нью-Йорк и стали его жителем, получите права штата в течение 30 дней. Проживание в штате 90 дней считается признаком резидентства."),
            GuideStep(id: "no-exchange", title: "Иностранные права не обмениваются",
                      detail: "Обмен без экзаменов возможен только для прав других штатов США, их территорий и провинций Канады. С правами другой страны нужно пройти весь процесс: письменный тест, 5-часовой курс и экзамен по вождению. На экзамене иностранные права сдаются.",
                      checklist: ["Письменный тест на learner permit", "5-часовой подготовительный курс", "Практический экзамен (road test)"]),
            GuideStep(id: "green-light", title: "Права можно получить независимо от статуса",
                      detail: "По закону Green Light жители штата от 16 лет могут получить стандартные права или разрешение ученика независимо от гражданства и иммиграционного статуса. Такие права помечены «NOT FOR FEDERAL PURPOSES»."),
            GuideStep(id: "translation", title: "Подготовьте перевод",
                      detail: "Если права не на английском, на экзамен по вождению нужен международный водительский документ (IDP) или заверенный перевод."),
        ],
        links: [usDMVForeign, usDMVMoving, usDMVPermit, usGreenLight],
        notice: countryNotice)

    static let usStatus = Guide(
        id: "us.status", theme: .language, symbol: "person.text.rectangle.fill",
        title: "США: продление статуса и Green Card",
        summary: "Продление пребывания, основания для Green Card, её замена, снятие условий и гражданство.",
        steps: [
            GuideStep(id: "extend", title: "Продлевайте пребывание до истечения срока",
                      detail: "Заявление на продление или смену статуса (обычно форма I-539) подаётся до окончания разрешённого срока в I-94. USCIS советует подавать минимум за 45 дней. Для ряда рабочих категорий продление подаёт работодатель по другой форме."),
            GuideStep(id: "green-card", title: "Изучите основания для Green Card",
                      detail: "Green Card можно получить по семейным, рабочим и другим основаниям. Наличие основания, очередь и требования зависят от конкретного случая; автоматически после переезда она не выдаётся."),
            GuideStep(id: "renew", title: "Своевременно заменяйте карту",
                      detail: "Десятилетнюю Green Card заменяют по форме I-90, если она истекла или истекает в ближайшие 6 месяцев, утеряна или повреждена. Квитанция о подаче продлевает подтверждение статуса."),
            GuideStep(id: "conditions", title: "Снимите условия с двухлетней карты",
                      detail: "Условную Green Card по браку не продлевают формой I-90: совместную форму I-751 подают в течение 90 дней до окончания её срока. Для инвесторов — форма I-829."),
            GuideStep(id: "citizenship", title: "Проверьте путь к гражданству",
                      detail: "Обычно подать на натурализацию (N-400) можно после 5 лет с Green Card или 3 лет, если вы в браке и живёте с гражданином США. Нужны требования по физическому присутствию и проживанию; подать можно за 90 дней до выполнения срока."),
            GuideStep(id: "scams", title: "Обращайтесь только к адвокатам",
                      detail: "Юридическую помощь по иммиграции дают только адвокаты и аккредитованные представители организаций, признанных Минюстом. «Нотариусы» (notario público) не вправе этого делать. Статус дела проверяйте на сайте USCIS."),
        ],
        links: [usI539, usGreenCard, usI90, usI751, usN400, usScams, usMOIA],
        notice: countryNotice)

    static let usEmergency = Guide(
        id: "us.emergency", theme: .safety, symbol: "phone.fill",
        title: "США: экстренная помощь",
        summary: "Номера экстренных служб и горячих линий Нью-Йорка.",
        steps: [
            GuideStep(id: "911", title: "911 — полиция, скорая, пожарные",
                      detail: "Звонок бесплатный, можно попросить переводчика. Полиция Нью-Йорка не вправе спрашивать об иммиграционном статусе пострадавших и свидетелей."),
            GuideStep(id: "311", title: "311 — городская справочная",
                      detail: "Неэкстренные вопросы: шум, отсутствие отопления, городские услуги, жалобы. Доступна по телефону и на портале 311."),
            GuideStep(id: "988", title: "988 — кризисная линия",
                      detail: "Круглосуточная психологическая помощь в кризисе: звонок, SMS или чат."),
            GuideStep(id: "poison", title: "Отравления",
                      detail: "Токсикологический центр Нью-Йорка: 212-POISONS (212-764-7667), круглосуточно. Национальная линия: 1-800-222-1222."),
            GuideStep(id: "legal", title: "Иммиграционная юридическая помощь",
                      detail: "Линия MOIA: 800-354-0365, пн–пт 9:00–20:00, сб–вс 9:00–17:00. Помогает найти бесплатную проверенную юридическую помощь."),
            GuideStep(id: "consulate", title: "Консульство вашей страны",
                      detail: "При утере паспорта, аресте или чрезвычайной ситуации свяжитесь с консульством своей страны в Нью-Йорке. Сохраните его адрес и телефон заранее."),
        ],
        links: [us311, us988, usPoison, usMOIA, usCityServices],
        notice: countryNotice)

    static let ukFirst30 = Guide(
        id: "uk.first30", theme: .city, symbol: "calendar.badge.checkmark",
        title: "Великобритания: первые 30 дней",
        summary: "eVisa и UKVI account, National Insurance number, GP, банк, Council Tax и транспорт в Лондоне.",
        steps: [
            GuideStep(id: "evisa", title: "Настройте UKVI account и проверьте eVisa",
                      detail: "eVisa заменили бумажные документы: все BRP истекли. Создайте UKVI account, подтвердите личность и проверьте имя, срок и условия статуса — право на работу, учёбу, обращение за пособиями. Чтобы путешествовать с eVisa, добавьте в аккаунт паспорт.",
                      checklist: ["Действующий паспорт", "Номер визового заявления (GWF или UAN)", "Телефон и email"]),
            GuideStep(id: "brp", title: "Если у вас был BRP",
                      detail: "Истёкший BRP можно использовать только для входа в UKVI account, получения share code и подачи на продление — в течение 24 месяцев после даты на карте, но не позже 31 декабря 2026 года."),
            GuideStep(id: "ni", title: "Проверьте или оформите National Insurance number",
                      detail: "Если у вас eVisa или был BRP, номер может уже быть — посмотрите его в UKVI account или на обороте BRP. Если номера нет и вы собираетесь работать, подайте заявку онлайн, находясь в Великобритании; оформление может занять до 4 недель. Начать работу можно до получения номера, если право на работу подтверждено."),
            GuideStep(id: "gp", title: "Зарегистрируйтесь у GP",
                      detail: "В Англии регистрация у семейного врача (GP) бесплатна. Не нужны документ, подтверждение адреса, иммиграционного статуса или NHS number. Практика может отказать, если не принимает новых пациентов или вы живёте вне её зоны."),
            GuideStep(id: "bank", title: "Откройте банковский счёт",
                      detail: "Банки устанавливают свои требования к документам и подтверждению адреса. Уточните список в выбранном банке; некоторые банки позволяют открыть счёт онлайн."),
            GuideStep(id: "counciltax", title: "Зарегистрируйтесь для Council Tax",
                      detail: "Council Tax — местный налог на жильё, его платит житель через свой council. Если вы живёте один, можно подать заявку на скидку 25%. Найдите свой council по почтовому индексу."),
            GuideStep(id: "transport", title: "Разберитесь с транспортом",
                      detail: "В Лондоне проезд оплачивается бесконтактной банковской картой, телефоном или картой Oyster. Маршруты — в планировщике TfL."),
        ],
        links: [ukEVisa, ukUKVIAccount, ukBRP, ukNI, ukGP, ukCouncilTax, ukCouncil, ukTfL],
        notice: countryNotice)

    static let ukWork = Guide(
        id: "uk.work", theme: .work, symbol: "briefcase.fill",
        title: "Великобритания: работа и налоги",
        summary: "Право на работу и share code, налоговый код PAYE, National Insurance и Self Assessment.",
        steps: [
            GuideStep(id: "conditions", title: "Проверьте условия своей визы",
                      detail: "Условия работы зависят от визы: могут действовать ограничения по работодателю, профессии или числу часов. Условия указаны в вашем eVisa."),
            GuideStep(id: "right-to-work", title: "Подтвердите право на работу",
                      detail: "Работодатель обязан проверить право на работу до начала работы. Можно дать ему share code и дату рождения или подходящий иммиграционный документ. Share code действует 90 дней, новый можно получить в любой момент."),
            GuideStep(id: "sponsor", title: "Проверьте спонсора, если виза этого требует",
                      detail: "Для визы Skilled Worker работодатель должен быть в реестре лицензированных спонсоров на GOV.UK. Запись в реестре не подтверждает конкретный оффер; не платите за вакансию."),
            GuideStep(id: "paye", title: "Проверьте налоговый код",
                      detail: "Налог и взносы National Insurance удерживаются из зарплаты через PAYE. Если у вас нет P45 с прошлой работы, заполните starter checklist. Временный «экстренный» код (W1, M1, X) обычно исправляется, когда HMRC получит данные."),
            GuideStep(id: "payslip", title: "Получайте расчётный лист",
                      detail: "Работодатель обязан выдавать payslip в день выплаты или раньше. Проверяйте в нём налог, National Insurance и оплату часов. Минимальная оплата труда пересматривается ежегодно в апреле — актуальные ставки на GOV.UK."),
            GuideStep(id: "self-assessment", title: "Узнайте, нужна ли декларация",
                      detail: "Self Assessment подают самозанятые и люди с доходами вне PAYE, например из-за рубежа. Онлайн-декларация и оплата — до 31 января после окончания налогового года."),
        ],
        links: [ukRightToWork, ukShareCode, ukSponsors, ukTaxCodes, ukStarter, ukPayslips, ukMinWage, ukSelfAssessment],
        notice: countryNotice)

    static let ukHousing = Guide(
        id: "uk.housing", theme: .budget, symbol: "house.fill",
        title: "Великобритания: жильё в Лондоне",
        summary: "Право на аренду, депозит, новые правила бессрочной аренды с 1 мая 2026 года и защита от мошенников.",
        steps: [
            GuideStep(id: "right-to-rent", title: "Подтвердите право на аренду",
                      detail: "В Англии арендодатель обязан проверить ваше право на аренду (Right to Rent). Можно дать share code или подходящий иммиграционный документ — отказать из-за отсутствия share code нельзя."),
            GuideStep(id: "deposit", title: "Знайте пределы депозита",
                      detail: "Залог — не больше 5 недельных арендных плат при годовой аренде до £50 000, бронирующий депозит — не больше недельной платы. Большинство других сборов с арендатора запрещено."),
            GuideStep(id: "protection", title: "Проверьте защиту депозита",
                      detail: "Арендодатель должен в течение 30 дней поместить депозит в одну из государственных схем защиты (DPS, MyDeposits, TDS) и сообщить вам, в какую."),
            GuideStep(id: "periodic", title: "Знайте новые правила аренды",
                      detail: "С 1 мая 2026 года договоры assured и assured shorthold в Англии стали бессрочными (assured periodic tenancies) без даты окончания. Выселить можно только по основаниям из уведомления section 8. Предоплату аренды до подписания договора требовать нельзя."),
            GuideStep(id: "bills", title: "Учтите дополнительные расходы",
                      detail: "Кроме аренды обычно оплачиваются Council Tax, коммунальные услуги и интернет. Уточните, что входит в арендную плату."),
            GuideStep(id: "scams", title: "Не попадитесь мошенникам",
                      detail: "Не переводите деньги до осмотра жилья и проверки арендодателя или агентства. Сохраняйте договор, опись имущества и фото квартиры при заезде."),
        ],
        links: [ukRightToRent, ukDeposit, ukPeriodic, ukTenantFees, ukEvictions],
        notice: countryNotice)

    static let ukHealth = Guide(
        id: "uk.health", theme: .health, symbol: "stethoscope",
        title: "Великобритания: медицина и NHS",
        summary: "Доступ к NHS, семейный врач, 111 и 999, рецепты и стоматология.",
        steps: [
            GuideStep(id: "ihs", title: "Проверьте доступ к NHS",
                      detail: "Большинство заявителей на визу платят медицинский сбор (IHS). С даты начала визы NHS для вас бесплатен, но рецепты, стоматология и проверка зрения оплачиваются отдельно."),
            GuideStep(id: "gp", title: "Зарегистрируйтесь у GP",
                      detail: "Семейный врач — первая точка обращения: приём, направления к специалистам, рецепты. Регистрация бесплатна и не требует документов."),
            GuideStep(id: "111", title: "NHS 111 — если нужна помощь срочно",
                      detail: "Если помощь нужна сейчас, но это не угроза жизни, используйте NHS 111 онлайн, в приложении NHS или по телефону 111. Можно попросить переводчика. Для ребёнка до 5 лет звоните."),
            GuideStep(id: "999", title: "999 — при угрозе жизни",
                      detail: "При угрозе жизни звоните 999 или идите в отделение A&E."),
            GuideStep(id: "prescriptions", title: "Оплата рецептов",
                      detail: "В Англии за каждый препарат по рецепту взимается фиксированная плата; в Шотландии и Уэльсе рецепты бесплатны. Бесплатно — детям до 16 лет, людям от 60 лет и другим льготникам. При частых рецептах выгоден prepayment certificate."),
            GuideStep(id: "dentist", title: "Найдите стоматолога NHS",
                      detail: "Стоматологическое лечение по NHS платное по фиксированным тарифам, но бесплатно для детей до 18 лет, беременных и ряда других групп. Уточняйте, принимает ли клиника новых пациентов NHS."),
        ],
        links: [ukIHS, ukGP, uk111, ukPrescriptions, ukDental],
        notice: countryNotice)

    static let ukSchool = Guide(
        id: "uk.school", theme: .family, symbol: "graduationcap.fill",
        title: "Великобритания: дети и школа",
        summary: "Запись в школу через council, сроки подачи, бесплатное питание и уход за детьми в Англии.",
        steps: [
            GuideStep(id: "council", title: "Подайте заявку через council",
                      detail: "Заявку в государственную школу подают через местный council, в том числе если вы только переехали в Англию. Если учебный год уже идёт, обратитесь в council за местом в течение года (in-year admission)."),
            GuideStep(id: "deadlines", title: "Соблюдайте сроки",
                      detail: "Заявки в начальную школу принимаются до 15 января, в среднюю — до 31 октября. Места в начальных школах объявляют 16 апреля, в средних — 1 марта."),
            GuideStep(id: "age", title: "Узнайте, когда ребёнку в школу",
                      detail: "Большинство детей идут в подготовительный класс Reception в сентябре после 4-летия. Обязательный школьный возраст наступает после 5-летия — точные даты на GOV.UK."),
            GuideStep(id: "meals", title: "Бесплатное школьное питание",
                      detail: "В Англии все дети в Reception, 1-м и 2-м классах государственных школ получают бесплатный обед. С 2026/27 учебного года право на бесплатное питание есть у детей из семей, получающих Universal Credit."),
            GuideStep(id: "childcare", title: "Бесплатный уход за детьми до школы",
                      detail: "Все дети 3–4 лет в Англии имеют право на 570 бесплатных часов в год (обычно 15 часов в неделю). Работающие родители детей от 9 месяцев могут получить до 30 часов в неделю — нужен National Insurance number, право подтверждается каждые 3 месяца."),
        ],
        links: [ukAdmissions, ukSchoolAge, ukMeals, ukChildcare34, ukChildcare],
        notice: countryNotice)

    static let ukDriving = Guide(
        id: "uk.driving", theme: .auto, symbol: "car.fill",
        title: "Великобритания: водительские права",
        summary: "Можно ли ездить с иностранными правами и когда их нужно обменять или сдать экзамены.",
        steps: [
            GuideStep(id: "check", title: "Проверьте свои права в сервисе GOV.UK",
                      detail: "Правила зависят от страны, выдавшей права, и от того, стали ли вы жителем Великобритании. Пройдите опрос «Driving in Great Britain on a non-GB licence» — он покажет, сколько можно ездить и нужен ли обмен."),
            GuideStep(id: "resident", title: "Учтите момент резидентства",
                      detail: "Для этих правил вы обычно считаетесь жителем, если проводите в Великобритании не менее 185 дней в календарном году."),
            GuideStep(id: "exchange", title: "Обменяйте права, если это разрешено",
                      detail: "Права некоторых стран можно обменять на британские без экзаменов. Есть ли ваша страна в списке, покажет сервис обмена на GOV.UK."),
            GuideStep(id: "tests", title: "Если обмен невозможен — сдайте экзамены",
                      detail: "Оформите provisional licence и сдайте теоретический и практический экзамены. Начните заранее: на экзамены бывает очередь."),
            GuideStep(id: "ni", title: "Северная Ирландия",
                      detail: "В Северной Ирландии действует отдельный порядок — смотрите nidirect."),
        ],
        links: [ukDrivingNonGB, ukExchangeLicence, ukProvisional],
        notice: countryNotice)

    static let ukStatus = Guide(
        id: "uk.status", theme: .language, symbol: "person.text.rectangle.fill",
        title: "Великобритания: продление визы и ILR",
        summary: "Продление разрешения, обновление данных eVisa, постоянное проживание (ILR) и гражданство.",
        steps: [
            GuideStep(id: "extend", title: "Продлевайте визу до окончания срока",
                      detail: "Подайте заявление на продление или смену визы до окончания текущего разрешения. Не ждите последнего дня — срок указан в вашем eVisa."),
            GuideStep(id: "update", title: "Обновляйте данные в UKVI account",
                      detail: "При получении нового паспорта обновите его в UKVI account, иначе возможны проблемы на границе. Пока ждёте решения по заявлению, изменить данные нельзя."),
            GuideStep(id: "ilr", title: "Проверьте путь к ILR",
                      detail: "ILR — постоянное проживание. Сейчас по многим маршрутам, например Skilled Worker, обычно нужно 5 лет, а выезды не должны превышать 180 дней в любые 12 месяцев. Заявителям 18–64 лет нужно сдать Life in the UK Test."),
            GuideStep(id: "reform", title: "Следите за реформой earned settlement",
                      detail: "Правительство объявило, что базовый срок до постоянного проживания увеличится с 5 до 10 лет, с более короткими путями для отдельных групп. По состоянию на декабрь 2026 года новые правила ещё не вступили в силу — следите за GOV.UK."),
            GuideStep(id: "citizenship", title: "Гражданство",
                      detail: "Обычно подать на гражданство можно через 12 месяцев после ILR при 5 годах проживания. Супругам британских граждан ждать 12 месяцев не нужно, но требуется 3 года проживания. Есть лимиты на выезды."),
        ],
        links: [ukILR, ukILRSkilled, ukLifeTest, ukEarnedSettlement, ukUpdateUKVI, ukCitizenship],
        notice: countryNotice)

    static let ukEmergency = Guide(
        id: "uk.emergency", theme: .safety, symbol: "phone.fill",
        title: "Великобритания: экстренная помощь",
        summary: "Номера экстренных служб и горячих линий Великобритании.",
        steps: [
            GuideStep(id: "999", title: "999 или 112 — полиция, скорая, пожарные",
                      detail: "Оба номера бесплатны и работают круглосуточно. 112 — общеевропейский аналог 999."),
            GuideStep(id: "101", title: "101 — полиция, не экстренно",
                      detail: "Для сообщений о происшествиях, которые не требуют срочного выезда. Звонок бесплатный."),
            GuideStep(id: "111", title: "NHS 111 — срочная медицинская помощь",
                      detail: "Когда помощь нужна сейчас, но угрозы жизни нет: онлайн, в приложении NHS или по номеру 111. Для людей с нарушением слуха — 18001 111 через Relay UK."),
            GuideStep(id: "samaritans", title: "Samaritans — 116 123",
                      detail: "Бесплатная круглосуточная эмоциональная поддержка, без выходных."),
            GuideStep(id: "consulate", title: "Консульство вашей страны",
                      detail: "При утере паспорта, аресте или чрезвычайной ситуации свяжитесь с посольством или консульством своей страны в Лондоне. Сохраните контакты заранее."),
        ],
        links: [ukEmergencyNumbers, ukPolice, uk111, ukSamaritans],
        notice: countryNotice)

    static let frFirst30 = Guide(
        id: "fr.first30", theme: .city, symbol: "calendar.badge.checkmark",
        title: "Франция: первые 30 дней",
        summary: "Валидация VLS-TS, OFII и договор об интеграции, медстраховка, банк, CAF и транспорт в Париже.",
        steps: [
            GuideStep(id: "vls-ts", title: "Валидируйте VLS-TS онлайн",
                      detail: "Если у вас долгосрочная виза VLS-TS, в течение 3 месяцев после въезда валидируйте её на сайте ANEF и оплатите сбор электронной гербовой маркой. Без валидации ваше пребывание перестаёт быть законным, и выехать из Шенгена и вернуться нельзя.",
                      checklist: ["Паспорт с визой", "Дата въезда", "Адрес во Франции", "Электронная гербовая марка (timbre fiscal)"]),
            GuideStep(id: "ofii", title: "Следите за письмами OFII и подпишите CIR",
                      detail: "При первом получении статуса для долгого проживания иностранцы подписывают с OFII республиканский договор об интеграции (CIR): гражданский курс из 4 занятий (24 часа) и курсы французского, если уровень ниже A2. Студенты, «talent», визитёры и ряд других категорий освобождены."),
            GuideStep(id: "health", title: "Оформите медстраховку",
                      detail: "Если вы работаете во Франции, вы застрахованы в системе PUMa с первого часа работы. Без работы право зависит от стабильного и законного проживания. Обратитесь в свою CPAM, чтобы получить номер социального страхования и carte Vitale. Дополнительная страховка (mutuelle) повышает возмещение расходов."),
            GuideStep(id: "bank", title: "Откройте банковский счёт",
                      detail: "Счёт нужен для зарплаты, аренды и пособий. Если банк отказал или не ответил за 15 дней, обратитесь в Banque de France: она назначит банк, который обязан открыть базовый счёт бесплатно, независимо от гражданства.",
                      checklist: ["Паспорт или вид на жительство", "Подтверждение адреса", "Письмо банка об отказе — для процедуры droit au compte"]),
            GuideStep(id: "caf", title: "Проверьте право на пособия CAF",
                      detail: "Жилищное пособие APL могут получать иностранцы с действующим видом на жительство. С 1 июля 2026 года студенты из стран вне ЕС/ЕЭЗ и Швейцарии имеют право на APL, только если получают стипендию CROUS, работают или учатся по контракту ученичества."),
            GuideStep(id: "transport", title: "Разберитесь с транспортом",
                      detail: "В Париже действует единая система проезда: проездные Navigo, билеты в приложениях и бесконтактная оплата. Маршруты — на сайте RATP."),
        ],
        links: [frVLSTS, frANEF, frTimbre, frCIR, frPUMa, frAmeli, frBankRight, frAPL, frCAF],
        notice: countryNotice)

    static let frWork = Guide(
        id: "fr.work", theme: .work, symbol: "briefcase.fill",
        title: "Франция: работа и налоги",
        summary: "Право на работу, проверка ВНЖ работодателем, расчётный лист, налог у источника и декларация.",
        steps: [
            GuideStep(id: "right", title: "Проверьте право на работу",
                      detail: "Право работать зависит от вида визы или карты пребывания. Некоторым статусам (например, VLS-TS «salarié» или сезонный работник) нужно отдельное разрешение на работу для каждого договора. Проверьте условия своего документа."),
            GuideStep(id: "employer-check", title: "Работодатель проверяет ваш ВНЖ",
                      detail: "Не менее чем за 2 рабочих дня до найма работодатель проверяет подлинность вашего вида на жительство в префектуре. Для студентов вместо этого подаётся именная декларация в префектуру. Если вы зарегистрированы в France Travail, проверка не нужна."),
            GuideStep(id: "contract", title: "Подпишите договор и получайте расчётный лист",
                      detail: "Сохраните трудовой договор (CDI или CDD). Расчётный лист (fiche de paie) обязателен при каждой выплате зарплаты; по умолчанию он электронный. Минимальная зарплата — SMIC, актуальная сумма на Service-Public."),
            GuideStep(id: "pas", title: "Налог удерживается из зарплаты",
                      detail: "Подоходный налог удерживает работодатель (prélèvement à la source) по ставке налоговой службы. Пока вы ни разу не подавали декларацию, применяется нейтральная ставка — она может не совпадать с вашей реальной."),
            GuideStep(id: "declaration", title: "Подавайте ежегодную декларацию",
                      detail: "Декларация о доходах подаётся каждую весну, даже если доход небольшой или налог уже удержан. При первой декларации обычно используют бумажную форму 2042 или обращаются в налоговую службу (SIP), чтобы создать онлайн-аккаунт.",
                      checklist: ["Паспорт или вид на жительство", "Адрес во Франции", "Расчётные листы за год"]),
            GuideStep(id: "jobseeker", title: "Если ищете работу",
                      detail: "Зарегистрируйтесь в France Travail — это государственная служба занятости. Право на пособие по безработице зависит от стажа работы во Франции."),
        ],
        links: [frWorkCheck, frPayslip, frSMIC, frPAS, frTaxReturn, frFirstReturn, frFranceTravail],
        notice: countryNotice)

    static let frHousing = Guide(
        id: "fr.housing", theme: .budget, symbol: "house.fill",
        title: "Франция: жильё в Париже",
        summary: "Документы для арендодателя, залог, ограничение арендной платы, гарантия Visale и страховка.",
        steps: [
            GuideStep(id: "documents", title: "Знайте, какие документы можно требовать",
                      detail: "Арендодатель может требовать только документы из официального списка (удостоверение личности, адрес, работа, доходы). Требовать другие документы или деньги за бронирование до подписания договора запрещено."),
            GuideStep(id: "guarantee", title: "Оформите гарантию Visale, если нет поручителя",
                      detail: "Visale — бесплатное поручительство Action Logement. Её могут получить молодые люди до 30 лет и ряд работников частного сектора старше 30. Заявку подают до подписания договора."),
            GuideStep(id: "deposit", title: "Проверьте сумму залога",
                      detail: "Залог (dépôt de garantie) не может превышать 1 месяц арендной платы без учёта коммунальных платежей для жилья без мебели и 2 месяца — для меблированного. Его возвращают в течение 1 месяца, если состояние квартиры не изменилось, иначе — в течение 2 месяцев."),
            GuideStep(id: "rent-control", title: "Проверьте арендную плату",
                      detail: "В Париже действует ограничение арендной платы. Сравните аренду с референсной ставкой в симуляторе на paris.fr; о превышении можно сообщить в мэрию."),
            GuideStep(id: "insurance", title: "Застрахуйте жильё",
                      detail: "Арендатор обязан застраховать жильё от рисков найма (пожар, взрыв, протечка) и передать справку при получении ключей, а затем ежегодно по запросу."),
            GuideStep(id: "winter", title: "Знайте о зимнем моратории",
                      detail: "С 1 ноября по 31 марта выселять арендаторов запрещено, за исключениями, установленными законом. Процедуру выселения могут начать, но исполнят её только после окончания моратория."),
            GuideStep(id: "scams", title: "Не попадитесь мошенникам",
                      detail: "Не переводите деньги до осмотра квартиры и подписания договора. Сверяйте собственника и составляйте опись состояния (état des lieux) при въезде и выезде."),
        ],
        links: [frRentDocs, frVisale, frDeposit, frRentControl, frParisRentControl, frInsurance, frWinter],
        notice: countryNotice)

    static let frHealth = Guide(
        id: "fr.health", theme: .health, symbol: "stethoscope",
        title: "Франция: медицина и страховка",
        summary: "PUMa и carte Vitale, лечащий врач, дополнительная страховка, C2S и AME.",
        steps: [
            GuideStep(id: "puma", title: "Зарегистрируйтесь в Assurance Maladie",
                      detail: "Работающие во Франции застрахованы в PUMa с начала работы; остальным нужна стабильная и законная резиденция. Свяжитесь с CPAM по месту жительства, чтобы завершить регистрацию."),
            GuideStep(id: "doctor", title: "Выберите лечащего врача",
                      detail: "Заявите médecin traitant — врача, который ведёт вас и направляет к специалистам. Условия возмещения уточняйте на ameli.fr."),
            GuideStep(id: "mutuelle", title: "Оформите дополнительную страховку",
                      detail: "Assurance Maladie возмещает часть расходов. Mutuelle (complémentaire santé) покрывает остаток; работодатель частного сектора обычно предлагает коллективную страховку."),
            GuideStep(id: "c2s", title: "Если доход низкий — C2S",
                      detail: "Complémentaire santé solidaire — бесплатная или недорогая дополнительная страховка для людей с небольшим доходом. Иностранцам нужен действующий вид на жительство и более 3 месяцев проживания."),
            GuideStep(id: "ame", title: "Если статуса нет — AME",
                      detail: "Государственная медпомощь AME предназначена для иностранцев без документов, проживающих во Франции более 3 месяцев, при доходе ниже порога. Дети защищены сразу."),
            GuideStep(id: "urgent", title: "Экстренная помощь",
                      detail: "15 — скорая медицинская помощь (SAMU), 112 — единый европейский номер. Список дежурных аптек и врачей можно узнать в мэрии."),
        ],
        links: [frPUMa, frAmeli, frC2S, frAME, frEmergencyNumbers],
        notice: countryNotice)

    static let frSchool = Guide(
        id: "fr.school", theme: .family, symbol: "graduationcap.fill",
        title: "Франция: дети и школа",
        summary: "Обязательное обучение с 3 лет, запись через мэрию и поддержка детей, не говорящих по-французски.",
        steps: [
            GuideStep(id: "duty", title: "Обучение обязательно с 3 до 16 лет",
                      detail: "Дети от 3 до 16 лет обязаны получать образование, а с 16 до 18 лет — учиться или работать по программе подготовки. Эти правила действуют независимо от гражданства."),
            GuideStep(id: "mairie", title: "Запишите ребёнка в мэрии",
                      detail: "В детский сад (maternelle) и начальную школу записывают сначала в мэрии округа, затем в самой школе. В мэрии нужны документ ребёнка и подтверждение адреса; если их нет, допускается заявление под честное слово.",
                      checklist: ["Документ, удостоверяющий личность ребёнка", "Подтверждение адреса", "Сертификат о записи из мэрии — для школы", "Подтверждение обязательных прививок"]),
            GuideStep(id: "allophone", title: "Поддержка детей, не говорящих по-французски",
                      detail: "Для детей от 6 лет, приехавших из-за границы, оценивают уровень знаний. Их зачисляют в обычный класс или в класс UPE2A с усиленным изучением французского."),
            GuideStep(id: "secondary", title: "Коллеж и лицей",
                      detail: "Для записи в коллеж или лицей обратитесь в академию (rectorat) или службу образования вашего департамента — там оценят уровень и подберут школу."),
        ],
        links: [frSchoolDuty, frSchoolAbroad],
        notice: countryNotice)

    static let frDriving = Guide(
        id: "fr.driving", theme: .auto, symbol: "car.fill",
        title: "Франция: водительские права",
        summary: "Сколько можно ездить с правами страны вне ЕС и как подать на обмен через ANTS.",
        steps: [
            GuideStep(id: "valid", title: "Иностранные права действуют 1 год",
                      detail: "Права страны вне ЕС/ЕЭЗ действуют во Франции 1 год с начала вашего обычного проживания. Чтобы ездить дольше, их нужно обменять."),
            GuideStep(id: "deadline", title: "Подайте на обмен в течение первого года",
                      detail: "Срок отсчитывается от выдачи первого вида на жительство, от онлайн-валидации VLS-TS или от наклейки OFII. Продление ВНЖ срок не обновляет."),
            GuideStep(id: "reciprocity", title: "Проверьте список стран взаимности",
                      detail: "Обменять можно только права стран, которые обменивают французские права. Если вашей страны нет в списке, придётся сдавать экзамены во Франции."),
            GuideStep(id: "ants", title: "Подайте заявление онлайн",
                      detail: "Заявление подаётся на сайте France Titres (ANTS) с оплатой электронной гербовой маркой. Категория прав должна совпадать с французской."),
            GuideStep(id: "students", title: "Студентам обмен не нужен",
                      detail: "Обладатели студенческой карты пребывания или карты RECE могут ездить по своим правам без обмена во время учёбы."),
        ],
        links: [frLicence, frANTS],
        notice: countryNotice)

    static let frStatus = Guide(
        id: "fr.status", theme: .language, symbol: "person.text.rectangle.fill",
        title: "Франция: продление ВНЖ и карта резидента",
        summary: "Сроки подачи на продление в ANEF, языковые требования с 2026 года, карта резидента и гражданство.",
        steps: [
            GuideStep(id: "window", title: "Подавайте на продление вовремя",
                      detail: "Через ANEF заявление подаётся не раньше чем за 4 месяца и не позже чем за 2 месяца до окончания визы или карты. Если продление пока подаётся в префектуре — в течение 2 месяцев до окончания. При опоздании без уважительной причины взимается дополнительный сбор."),
            GuideStep(id: "attestation", title: "Сохраните подтверждения подачи",
                      detail: "После подачи в ANEF сразу приходит подтверждение подачи — это не документ на пребывание. Если досье полное и подано в срок, выдаётся подтверждение продления рассмотрения (attestation de prolongation d'instruction): оно подтверждает законное пребывание до решения."),
            GuideStep(id: "language", title: "Подготовьтесь к языковым требованиям",
                      detail: "С 1 января 2026 года для первой многолетней карты пребывания нужен французский уровня A2, для первой карты резидента — B1, а также сдача гражданского экзамена. Уровень подтверждается тестом TCF или TEF или дипломом из официального списка."),
            GuideStep(id: "resident", title: "Карта резидента на 10 лет",
                      detail: "Карту резидента обычно можно получить после 5 лет законного непрерывного проживания при стабильных ресурсах, знании французского и сдаче гражданского экзамена. Она действует 10 лет и продлевается."),
            GuideStep(id: "naturalisation", title: "Гражданство",
                      detail: "Для натурализации обычно нужно не менее 5 лет проживания во Франции, французский уровня B2, сдача гражданского экзамена и собеседование. Для отдельных категорий срок короче."),
        ],
        links: [frANEF, frRenewal, frProlongation, frLanguage, frNaturalisation, frStayCards],
        notice: countryNotice)

    static let frEmergency = Guide(
        id: "fr.emergency", theme: .safety, symbol: "phone.fill",
        title: "Франция: экстренная помощь",
        summary: "Номера экстренных служб и горячих линий Франции.",
        steps: [
            GuideStep(id: "112", title: "112 — единый номер экстренных служб",
                      detail: "Работает по всей Европе, бесплатно и круглосуточно."),
            GuideStep(id: "15-17-18", title: "15 — скорая, 17 — полиция, 18 — пожарные",
                      detail: "15 — SAMU при угрозе здоровью, 17 — полиция и жандармерия, 18 — пожарные, в том числе при несчастных случаях."),
            GuideStep(id: "114", title: "114 — для глухих и тех, кто не может говорить",
                      detail: "Связь по SMS, видео или в чате. Подходит и пострадавшим, которые не могут говорить вслух."),
            GuideStep(id: "115", title: "115 — экстренное жильё",
                      detail: "Samu social помогает людям без жилья найти ночлег."),
            GuideStep(id: "hotlines", title: "Горячие линии помощи",
                      detail: "119 — ребёнок в опасности, 3919 — помощь женщинам, пострадавшим от насилия (не экстренная служба), 3114 — профилактика суицида, круглосуточно и бесплатно."),
            GuideStep(id: "consulate", title: "Консульство вашей страны",
                      detail: "При утере паспорта, аресте или чрезвычайной ситуации свяжитесь с посольством или консульством своей страны в Париже. Сохраните контакты заранее."),
        ],
        links: [frEmergencyNumbers, fr3114],
        notice: countryNotice)

    static let trFirst30 = Guide(
        id: "tr.first30", theme: .city, symbol: "calendar.badge.checkmark",
        title: "Турция: первые 30 дней",
        summary: "Срок пребывания, e-İkamet, адрес, YKN и e-Devlet, телефон, налоговый номер и землетрясения.",
        steps: [
            GuideStep(id: "stay", title: "Проверьте, сколько можно находиться без ВНЖ",
                      detail: "Без вида на жительство можно оставаться в пределах срока визы или безвизового режима. Если планируете жить дольше или больше 90 дней — нужен ВНЖ (ikamet izni)."),
            GuideStep(id: "ikamet", title: "Подайте заявление на ВНЖ в e-İkamet",
                      detail: "Заполните заявление в системе e-İkamet до окончания разрешённого срока, затем придите на приём в миграционную службу провинции с документами. Паспорт должен быть действителен на 60 дней дольше запрашиваемого ВНЖ.",
                      checklist: ["Паспорт и его копия", "Фотографии", "Договор аренды или адрес проживания", "Медицинская страховка", "Подтверждение средств"]),
            GuideStep(id: "address", title: "Зарегистрируйте адрес",
                      detail: "Адрес должен быть в системе адресной регистрации. Получившие ВНЖ или разрешение на работу в консульстве регистрируются не позднее 20 рабочих дней после въезда. При переезде обновите адрес."),
            GuideStep(id: "ykn", title: "YKN и e-Devlet",
                      detail: "С ВНЖ вы получаете номер иностранца YKN (11 цифр, обычно начинается с 99). С картой ВНЖ можно получить пароль e-Devlet в отделении PTT — он нужен для большинства онлайн-услуг."),
            GuideStep(id: "imei", title: "Зарегистрируйте телефон в течение 120 дней",
                      detail: "Телефон, привезённый из-за границы, работает в турецких сетях 120 дней с даты въезда. Обладатели YKN регистрируют его только через e-Devlet после оплаты сбора; регистрация возможна раз в 3 года. Размер сбора проверьте на сайте GİB."),
            GuideStep(id: "tax", title: "Получите налоговый номер",
                      detail: "Налоговый номер нужен для банка, аренды и коммунальных договоров. Иностранцы подают заявку онлайн на портале GİB."),
            GuideStep(id: "quake", title: "Подготовьтесь к землетрясению",
                      detail: "Найдите ближайший пункт сбора в сервисе AFAD на e-Devlet, обсудите с семьёй план действий и держите тревожный рюкзак."),
        ],
        links: [trEIkamet, trGoc, trNonCitizens, trIMEI, trIMEIRegister, trTaxNumber, trAssembly],
        notice: countryNotice)

    static let trWork = Guide(
        id: "tr.work", theme: .work, symbol: "briefcase.fill",
        title: "Турция: работа и налоги",
        summary: "Разрешение на работу e-İzin, SGK, налоговый номер и куда обращаться при нарушениях.",
        steps: [
            GuideStep(id: "permit", title: "Работа только с разрешением",
                      detail: "Иностранцу нужно разрешение на работу (çalışma izni). Его оформляет работодатель через систему e-İzin Министерства труда. Действующее разрешение на работу считается видом на жительство."),
            GuideStep(id: "contract", title: "Заключите трудовой договор",
                      detail: "Проверьте в договоре должность, зарплату, рабочее время и дату начала. Сохраните копию договора и расчётные листы."),
            GuideStep(id: "sgk", title: "Проверьте страхование SGK",
                      detail: "Иностранцы, работающие по трудовому договору, застрахованы в SGK: это пенсионный стаж и медицина. Исключения возможны для граждан стран с соглашением о соцобеспечении. Свои записи проверяйте в e-Devlet."),
            GuideStep(id: "tax", title: "Налоги",
                      detail: "Налог на доходы и взносы удерживает работодатель. Если у вас доходы вне зарплаты, уточните обязанность подавать декларацию в GİB."),
            GuideStep(id: "help", title: "Если нарушают права",
                      detail: "По вопросам трудовых прав и SGK звоните на линию ALO 170 Министерства труда. Не работайте без разрешения: это может привести к отмене ВНЖ и запрету въезда."),
        ],
        links: [trWorkPermit, trCSGB, trSGKScope, trGIB, trIskur],
        notice: countryNotice)

    static let trHousing = Guide(
        id: "tr.housing", theme: .budget, symbol: "house.fill",
        title: "Турция: жильё в Стамбуле",
        summary: "Договор аренды, налоговый номер, коммунальные услуги, страхование от землетрясений и адрес.",
        steps: [
            GuideStep(id: "contract", title: "Заключите письменный договор",
                      detail: "Договор аренды (kira sözleşmesi) нужен для ВНЖ и регистрации адреса. Проверьте собственника по документу о праве собственности (tapu), сумму залога и порядок повышения аренды."),
            GuideStep(id: "address", title: "Проверьте, можно ли зарегистрироваться по адресу",
                      detail: "Перед подписанием уточните в миграционной службе, принимают ли в этом районе адрес для ВНЖ иностранцев: в некоторых кварталах регистрация ограничена."),
            GuideStep(id: "utilities", title: "Переоформите коммунальные услуги",
                      detail: "Электричество, газ и воду обычно переоформляют на арендатора. Для договоров понадобятся налоговый номер или YKN и договор аренды."),
            GuideStep(id: "dask", title: "Страхование от землетрясений",
                      detail: "Обязательная страховка жилья от землетрясений (ZDS, бывшая DASK) оформляется на собственника. Арендатор не может оформить её на себя, но проверяют её при подключении электричества и воды — спросите полис у арендодателя."),
            GuideStep(id: "scams", title: "Не попадитесь мошенникам",
                      detail: "Не переводите деньги до осмотра квартиры и проверки собственника. Сохраняйте договор, расписки и фото состояния жилья при заезде."),
        ],
        links: [trGoc, trDASK, trTaxNumber, trAssembly],
        notice: countryNotice)

    static let trHealth = Guide(
        id: "tr.health", theme: .health, symbol: "stethoscope",
        title: "Турция: медицина и страховка",
        summary: "Страховка для ВНЖ, SGK для работающих, добровольное GSS, запись к врачу и экстренная помощь.",
        steps: [
            GuideStep(id: "insurance", title: "Страховка для ВНЖ",
                      detail: "Медицинская страховка на весь срок требуется для большинства видов ВНЖ и для бессрочного ВНЖ. Требования к полису уточните на сайте миграционной службы."),
            GuideStep(id: "sgk", title: "Медицина через работу",
                      detail: "Работающие по трудовому договору застрахованы в SGK и получают медицинскую помощь по общему медстрахованию."),
            GuideStep(id: "gss", title: "Добровольное GSS",
                      detail: "Иностранцы, которые непрерывно живут в Турции не меньше года, могут по заявлению подключиться к общему медстрахованию (GSS) SGK."),
            GuideStep(id: "doctor", title: "Запись к врачу",
                      detail: "В государственные больницы записываются через систему MHRS (сайт, приложение или телефон 182). Результаты анализов и рецепты видны в e-Nabız."),
            GuideStep(id: "112", title: "Экстренная помощь — 112",
                      detail: "При угрозе жизни звоните 112. Аптеки ночью и в выходные работают по графику дежурств (nöbetçi eczane)."),
        ],
        links: [trGSS, trSGKScope, trSaglik, trENabiz, tr112],
        notice: countryNotice)

    static let trSchool = Guide(
        id: "tr.school", theme: .family, symbol: "graduationcap.fill",
        title: "Турция: дети и школа",
        summary: "Семейный ВНЖ, запись в государственную школу, турецкий язык и признание дипломов.",
        steps: [
            GuideStep(id: "family", title: "Семейный ВНЖ",
                      detail: "Дети иностранца с ВНЖ получают семейный ВНЖ (aile ikamet izni). До 18 лет он даёт право учиться в начальной и средней школе без студенческого ВНЖ. Для семейного ВНЖ нужна медстраховка на всех членов семьи."),
            GuideStep(id: "enrol", title: "Запишите ребёнка в школу",
                      detail: "За местом в государственной школе обращайтесь в ближайшую школу или районное управление образования (İlçe Milli Eğitim). Понадобятся документ ребёнка с YKN и документы о прежнем обучении."),
            GuideStep(id: "language", title: "Обучение на турецком",
                      detail: "В государственных школах обучение идёт на турецком. Узнайте в школе о поддержке для детей, которые ещё не говорят по-турецки; есть также частные и международные школы."),
            GuideStep(id: "recognition", title: "Признание документов об образовании",
                      detail: "Для перевода из иностранной школы может понадобиться признание (denklik) в управлении образования. Иностранные вузовские дипломы признаёт YÖK."),
        ],
        links: [trMEB, trIstanbulMEB, trYOK, trGoc],
        notice: countryNotice)

    static let trDriving = Guide(
        id: "tr.driving", theme: .auto, symbol: "car.fill",
        title: "Турция: водительские права",
        summary: "Езда с иностранными правами и обмен на турецкие в управлении NVİ.",
        steps: [
            GuideStep(id: "foreign", title: "Иностранные права",
                      detail: "Иностранцы могут ездить по своим правам ограниченное время после въезда; живущим в Турции по ВНЖ права обычно нужно обменять. Точный срок для вашей ситуации уточните в NVİ."),
            GuideStep(id: "exchange", title: "Обмен на турецкие права",
                      detail: "Обмен иностранных прав проводят управления NVİ (Nüfus ve Vatandaşlık İşleri) по записи. Обычно нужны оригинал прав с нотариальным переводом, медицинская справка и фото."),
            GuideStep(id: "translation", title: "Перевод",
                      detail: "Переводы документов делают присяжные переводчики (yeminli tercüman) и заверяет нотариус."),
            GuideStep(id: "rules", title: "Правила дороги",
                      detail: "Штрафы и баллы проверяйте в e-Devlet. При ДТП звоните 112."),
        ],
        links: [trNVI, trNonCitizens, tr112],
        notice: countryNotice)

    static let trStatus = Guide(
        id: "tr.status", theme: .language, symbol: "person.text.rectangle.fill",
        title: "Турция: продление ВНЖ и бессрочный ВНЖ",
        summary: "Сроки продления, перерывы в проживании, условия бессрочного ВНЖ и последствия просрочки.",
        steps: [
            GuideStep(id: "renew", title: "Продлевайте ВНЖ вовремя",
                      detail: "Заявление на продление подаётся в e-İkamet не раньше чем за 60 дней до окончания ВНЖ и в любом случае до его истечения. После подачи выдаётся документ, с которым можно оставаться в Турции до решения."),
            GuideStep(id: "gaps", title: "Следите за выездами",
                      detail: "Выезды из Турции дольше 6 месяцев за год или больше 1 года за последние 5 лет прерывают проживание — прежние сроки не засчитываются."),
            GuideStep(id: "long", title: "Бессрочный ВНЖ",
                      detail: "Бессрочный ВНЖ (uzun dönem ikamet izni) выдаётся после 8 лет непрерывного проживания по ВНЖ. Условия: без социальной помощи последние 3 года, достаточный и регулярный доход, действующая медстраховка. Обладателям гуманитарного ВНЖ и временной защиты переход недоступен."),
            GuideStep(id: "overstay", title: "Не допускайте просрочки",
                      detail: "За нарушение срока пребывания при выезде взимается штраф и может быть установлен запрет на въезд."),
        ],
        links: [trEIkamet, trLaw6458, trGoc, trImmigrationGuide],
        notice: countryNotice)

    static let trEmergency = Guide(
        id: "tr.emergency", theme: .safety, symbol: "phone.fill",
        title: "Турция: экстренная помощь",
        summary: "Номера экстренных служб и горячих линий Турции.",
        steps: [
            GuideStep(id: "112", title: "112 — скорая, полиция, пожарные",
                      detail: "Единый номер экстренных служб. Звонок бесплатный."),
            GuideStep(id: "170", title: "ALO 170 — трудовые права и SGK",
                      detail: "Линия Министерства труда по вопросам работы и социального страхования."),
            GuideStep(id: "153", title: "153 — городские службы Стамбула",
                      detail: "Линия мэрии Стамбула (İBB) по городским проблемам: транспорт, дороги, коммунальные службы."),
            GuideStep(id: "125", title: "ALO DASK 125",
                      detail: "Вопросы по обязательному страхованию от землетрясений."),
            GuideStep(id: "quake", title: "Землетрясение",
                      detail: "Заранее найдите пункт сбора в сервисе AFAD на e-Devlet. Во время толчков: «пригнись, укройся, держись»."),
            GuideStep(id: "consulate", title: "Консульство вашей страны",
                      detail: "При утере паспорта, аресте или чрезвычайной ситуации обращайтесь в консульство своей страны в Стамбуле. Сохраните контакты заранее."),
        ],
        links: [tr112, trAFAD, trAssembly, trDASK],
        notice: countryNotice)

    static let aeFirst30 = Guide(
        id: "ae.first30", theme: .city, symbol: "calendar.badge.checkmark",
        title: "ОАЭ: первые 30 дней",
        summary: "Рабочая виза, медосмотр, Emirates ID, Ejari и DEWA, банк, SIM-карта и транспорт в Дубае.",
        steps: [
            GuideStep(id: "visa", title: "Пройдите шаги резидентской визы",
                      detail: "Для работников процесс запускает работодатель: разрешение на въезд, медосмотр, биометрия, Emirates ID и разрешение на проживание. Заявители от 18 лет проходят медосмотр и проверку безопасности.",
                      checklist: ["Паспорт", "Фотография", "Разрешение на въезд", "Медицинская страховка"]),
            GuideStep(id: "eid", title: "Получите Emirates ID",
                      detail: "Emirates ID обязателен для всех резидентов, включая детей. Он нужен для банка, SIM-карты, аренды и госуслуг; срок карты совпадает со сроком визы."),
            GuideStep(id: "uaepass", title: "Настройте UAE PASS",
                      detail: "UAE PASS — цифровая личность для входа на госпорталы, в том числе u.ae, и для подписания документов."),
            GuideStep(id: "ejari", title: "Зарегистрируйте аренду в Ejari",
                      detail: "Договор аренды в Дубае регистрируют в Ejari Земельного департамента — на сайте, в приложении Dubai REST или в центрах Trustee. Регистрация обязательна для подключения коммунальных услуг."),
            GuideStep(id: "dewa", title: "Подключите электричество и воду",
                      detail: "После регистрации в Ejari DEWA присылает письмо с данными о залоге и ссылкой на оплату."),
            GuideStep(id: "bank", title: "Откройте банковский счёт",
                      detail: "Банки обычно просят Emirates ID, резидентскую визу, паспорт и справку о зарплате; иногда — подтверждение адреса."),
            GuideStep(id: "transport", title: "Купите карту nol",
                      detail: "В метро, автобусах и трамвае Дубая платят картой nol. Именная карта Blue подходит резидентам; Gold даёт доступ в вагон Gold Class."),
        ],
        links: [aeICPFaq, aeWorkVisa, aeEmiratesID, aeEjari, aeUtilities, aeBanking, aeNol],
        notice: countryNotice)

    static let aeWork = Guide(
        id: "ae.work", theme: .work, symbol: "briefcase.fill",
        title: "ОАЭ: работа и налоги",
        summary: "Разрешение MOHRE, срочный трудовой договор, WPS, ILOE, выплата при увольнении и отсутствие подоходного налога.",
        steps: [
            GuideStep(id: "permit", title: "Работайте только с разрешением",
                      detail: "Работать в ОАЭ без действующего разрешения на работу MOHRE незаконно. Заявление подаёт работодатель."),
            GuideStep(id: "contract", title: "Проверьте трудовой договор",
                      detail: "В частном секторе заключаются срочные трудовые договоры. Сверьте должность и зарплату с оффером. Испытательный срок — не больше 6 месяцев."),
            GuideStep(id: "wps", title: "Зарплата через WPS",
                      detail: "Компании, зарегистрированные в MOHRE, обязаны платить зарплату в срок через систему защиты заработной платы (WPS) — на банковский счёт."),
            GuideStep(id: "iloe", title: "Подпишитесь на ILOE",
                      detail: "Страхование от потери работы (ILOE) обязательно для работников частного и федерального госсектора. За неподписку и неуплату взносов назначается штраф. Освобождены, например, инвесторы, домашние работники и лица младше 18 лет."),
            GuideStep(id: "gratuity", title: "Выплата при увольнении",
                      detail: "После года работы положена выплата за выслугу (gratuity). Работодатель должен выплатить зарплату, остальные суммы и gratuity в течение 14 дней после окончания работы."),
            GuideStep(id: "tax", title: "Налоги",
                      detail: "Подоходного налога для физических лиц в ОАЭ нет; действует НДС 5%. Налоговые обязанности в стране гражданства уточните отдельно."),
            GuideStep(id: "complaint", title: "Если нарушают права",
                      detail: "Трудовые споры: колл-центр MOHRE 80084, сайт и приложение MOHRE. Сначала MOHRE пытается урегулировать спор, затем передаёт дело в суд."),
        ],
        links: [aeWorkPermits, aeContracts, aeWages, aeILOE, aeGratuity, aeTax, aeLabourDispute],
        notice: countryNotice)

    static let aeHousing = Guide(
        id: "ae.housing", theme: .budget, symbol: "house.fill",
        title: "ОАЭ: жильё в Дубае",
        summary: "Договор аренды, Ejari, DEWA и защита от мошенников.",
        steps: [
            GuideStep(id: "contract", title: "Подпишите договор аренды",
                      detail: "Проверьте в договоре срок, сумму, количество платежей, залог и кто отвечает за обслуживание."),
            GuideStep(id: "ejari", title: "Зарегистрируйте договор в Ejari",
                      detail: "Регистрация договора в Ejari обязательна. Подать заявку может арендатор — онлайн, в приложении Dubai REST или в центре Trustee. Ejari нужен для подключения DEWA; заверенный договор аренды понадобится и для семейной визы."),
            GuideStep(id: "dewa", title: "DEWA и залог",
                      detail: "Электричество и воду подключают после Ejari: DEWA пришлёт письмо со ссылкой на оплату залога."),
            GuideStep(id: "scams", title: "Не попадитесь мошенникам",
                      detail: "Не платите до осмотра жилья и проверки, что арендодатель или агент вправе сдавать объект. Сохраняйте договор, квитанции и фото при заезде."),
        ],
        links: [aeEjari, aeLeasing, aeUtilities],
        notice: countryNotice)

    static let aeHealth = Guide(
        id: "ae.health", theme: .health, symbol: "stethoscope",
        title: "ОАЭ: медицина и страховка",
        summary: "Обязательная страховка в Дубае, медосмотр для визы и экстренная помощь.",
        steps: [
            GuideStep(id: "insurance", title: "Страховка обязательна",
                      detail: "В Дубае работодатель обязан застраховать работника, а спонсор — членов семьи. С 1 января 2025 года страховка работников частного сектора и домашних работников стала условием выдачи и продления ВНЖ по всей стране."),
            GuideStep(id: "medical", title: "Медосмотр для визы",
                      detail: "Для резидентской визы заявители от 18 лет проходят медосмотр. В Дубае его проводят центры Dubai Health (Salem). При продлении все резиденты проходят скрининг на туберкулёз."),
            GuideStep(id: "network", title: "Пользуйтесь сетью страховщика",
                      detail: "Уточните, какие клиники и аптеки входят в сеть вашей страховки и какую часть оплачиваете сами."),
            GuideStep(id: "emergency", title: "Экстренная помощь — 998",
                      detail: "Скорая помощь — 998, полиция — 999. В экстренном случае помощь оказывают независимо от страховки."),
        ],
        links: [aeHealthInsurance, aeMedical, aeFitnessCentres, aeEmergencyNumbers],
        notice: countryNotice)

    static let aeSchool = Guide(
        id: "ae.school", theme: .family, symbol: "graduationcap.fill",
        title: "ОАЭ: дети и школа",
        summary: "Семейная виза, частные школы под надзором KHDA и условия приёма в государственные школы.",
        steps: [
            GuideStep(id: "visa", title: "Оформите семейную визу",
                      detail: "Резидент может спонсировать супруга, незамужних дочерей, сыновей до 25 лет и детей с особыми потребностями при минимальной зарплате, установленной ICP/GDRFA. Условия меняются — проверяйте на u.ae."),
            GuideStep(id: "private", title: "Частные школы",
                      detail: "Большинство детей иностранцев учатся в частных школах. В Дубае их инспектирует KHDA: рейтинги от Outstanding до Very Weak, от рейтинга зависит допустимое повышение платы."),
            GuideStep(id: "public", title: "Государственные школы",
                      detail: "Иностранцы могут учиться в государственных школах за плату и при условиях: например, родитель работает в госструктуре, высокие оценки, ограничение доли иностранных учеников. Обучение — на арабском."),
            GuideStep(id: "apply", title: "Подавайте заявки заранее",
                      detail: "Места в популярных школах заканчиваются быстро. Подготовьте Emirates ID ребёнка, документы о прежнем обучении и прививках."),
        ],
        links: [aeFamilyVisa, aeKHDARole, aePrivateSchools, aePublicSchools],
        notice: countryNotice)

    static let aeDriving = Guide(
        id: "ae.driving", theme: .auto, symbol: "car.fill",
        title: "ОАЭ: водительские права",
        summary: "Когда можно ездить с иностранными правами, обмен в RTA и обучение в автошколе.",
        steps: [
            GuideStep(id: "visitor", title: "Туристам",
                      detail: "По визе посетителя в Дубае можно ездить только с правами стран GCC или стран из списка RTA."),
            GuideStep(id: "exchange", title: "Обмен прав для резидентов",
                      detail: "Резиденты из примерно 60 стран из списка RTA могут обменять действующие права без экзаменов (нужна проверка зрения). Для части стран обмен доступен только гражданам этой страны и только для легковых авто; для некоторых нужен заверенный перевод."),
            GuideStep(id: "school", title: "Если обмен невозможен",
                      detail: "Нужно пройти обучение в зарегистрированной автошколе и сдать все экзамены."),
            GuideStep(id: "salik", title: "Платные дороги и штрафы",
                      detail: "Проезд через ворота Salik на дорогах Дубая платный. Штрафы проверяйте в приложении RTA или Dubai Police."),
        ],
        links: [aeLicence, aeLicenceExchange],
        notice: countryNotice)

    static let aeStatus = Guide(
        id: "ae.status", theme: .language, symbol: "person.text.rectangle.fill",
        title: "ОАЭ: продление визы и долгосрочный статус",
        summary: "Продление визы и Emirates ID, льготный период, штрафы за просрочку, Golden и Green Visa.",
        steps: [
            GuideStep(id: "renew", title: "Продлевайте визу и Emirates ID",
                      detail: "Рабочая виза выдаётся на 2 года и продлевается. Emirates ID можно продлить за 6 месяцев до окончания; при отмене визы Emirates ID аннулируется автоматически."),
            GuideStep(id: "grace", title: "Льготный период",
                      detail: "После отмены или окончания ВНЖ даётся льготный период — до 6 месяцев в зависимости от категории. За это время смените статус или выезжайте."),
            GuideStep(id: "fines", title: "Проверяйте штрафы",
                      detail: "За просрочку пребывания начисляются штрафы. Проверить их можно на сайте GDRFA по номеру файла, Emirates ID или паспорта."),
            GuideStep(id: "longterm", title: "Golden и Green Visa",
                      detail: "Постоянного ВНЖ в ОАЭ нет — долгосрочные визы продлеваемые. Golden Visa на 5 или 10 лет: инвесторы, предприниматели, таланты и редкие специалисты, выпускники. Green Visa на 5 лет: квалифицированные специалисты, фрилансеры, инвесторы."),
        ],
        links: [aeResidenceRules, aeEmiratesID, aeFines, aeGolden, aeGreen, aeGDRFA],
        notice: countryNotice)

    static let aeEmergency = Guide(
        id: "ae.emergency", theme: .safety, symbol: "phone.fill",
        title: "ОАЭ: экстренная помощь",
        summary: "Номера экстренных служб и горячих линий ОАЭ.",
        steps: [
            GuideStep(id: "999", title: "999 — полиция",
                      detail: "Экстренный вызов полиции, круглосуточно."),
            GuideStep(id: "998", title: "998 — скорая помощь",
                      detail: "Вызов скорой медицинской помощи."),
            GuideStep(id: "997", title: "997 — пожарные (гражданская оборона)",
                      detail: "Пожар и спасательные операции."),
            GuideStep(id: "991", title: "991 — DEWA",
                      detail: "Аварии электро- и водоснабжения в Дубае."),
            GuideStep(id: "80084", title: "80084 — трудовые споры MOHRE",
                      detail: "Бесплатная линия консультаций и трудовых жалоб."),
            GuideStep(id: "consulate", title: "Консульство вашей страны",
                      detail: "При утере паспорта, аресте или чрезвычайной ситуации обращайтесь в консульство своей страны в Дубае. Сохраните контакты заранее."),
        ],
        links: [aeEmergencyNumbers, aeLabourDispute],
        notice: countryNotice)

    /// Step-by-step guides for an international destination (empty for Kazakhstan, which has its own modules).
    static func guides(for city: MapCity) -> [Guide] {
        switch city {
        case .newYork: return [usFirst30, usWork, usHousing, usHealth, usSchool, usDriving, usStatus]
        case .london: return [ukFirst30, ukWork, ukHousing, ukHealth, ukSchool, ukDriving, ukStatus]
        case .paris: return [frFirst30, frWork, frHousing, frHealth, frSchool, frDriving, frStatus]
        case .istanbul: return [trFirst30, trWork, trHousing, trHealth, trSchool, trDriving, trStatus]
        case .dubai: return [aeFirst30, aeWork, aeHousing, aeHealth, aeSchool, aeDriving, aeStatus]
        case .almaty, .astana: return []
        }
    }

    /// Emergency numbers and help lines for an international destination.
    static func emergencyGuide(for city: MapCity) -> Guide? {
        switch city {
        case .newYork: return usEmergency
        case .london: return ukEmergency
        case .paris: return frEmergency
        case .istanbul: return trEmergency
        case .dubai: return aeEmergency
        case .almaty, .astana: return nil
        }
    }
}
