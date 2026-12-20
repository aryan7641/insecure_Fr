import React, { useState, useRef, useEffect } from 'react';
import { 
  UploadCloud, FileText, CheckCircle2, AlertTriangle, 
  Shield, User, Car, DollarSign, Users, Loader, RefreshCw, XCircle, ArrowRight,
  ExternalLink, ZoomIn, ZoomOut, Check, ChevronDown, Sparkles, Building2, Plane, Home,
  FileCheck
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { useToast } from '../../context/ToastContext';
import { useAgency } from '../../context/AgencyContext';
import { apiClient } from '../../api/client';
import { INSURANCE_TAXONOMY, getSubtypeConfig } from '../../schemas/insuranceTaxonomy';
import { SUBTYPE_SCHEMAS, getSubtypeSchema } from '../../schemas/insuranceSubtypeSchemas';
import { formatINR } from '../../utils/formatters';

export const PolicyPdfUploadModal = ({ isOpen, onClose, onSaveSuccess, resumeDocId = null }) => {
  const { addToast } = useToast();
  const { currentAgency } = useAgency();
  const fileInputRef = useRef(null);
  const agencyId = currentAgency?.id || currentAgency?._id || localStorage.getItem('insecure_agency_id');

  // Workflow steps: 'select_or_upload' -> 'extracting' -> 'review'
  const [step, setStep] = useState('select_or_upload');
  const [selectedType, setSelectedType] = useState('health');
  const [selectedSubtype, setSelectedSubtype] = useState('family_floater');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  // Resume / Load existing draft document
  useEffect(() => {
    if (isOpen && resumeDocId && agencyId) {
      const loadResumeDoc = async () => {
        setIsProcessing(true);
        setStep('extracting');
        try {
          const res = await apiClient.get(`/agencies/${agencyId}/ocr/${resumeDocId}/result`);
          const data = res.data?.data || res.data;
          applyExtractionResult(data);
        } catch (err) {
          console.error('Failed to load pending draft:', err);
          addToast(err.response?.data?.message || err.message || 'Failed to load policy draft', 'danger');
          setStep('select_or_upload');
        } finally {
          setIsProcessing(false);
        }
      };
      loadResumeDoc();
    }
  }, [isOpen, resumeDocId, agencyId]);
  
  // Classification & Review State
  const [classification, setClassification] = useState(null);
  const [pipelineMetrics, setPipelineMetrics] = useState(null);
  const [isChangingSubtype, setIsChangingSubtype] = useState(false);
  const [documentId, setDocumentId] = useState(null);
  const [blobUrl, setBlobUrl] = useState(null); // kept for reference, NOT used in iframe directly
  const [presignedPdfUrl, setPresignedPdfUrl] = useState(null); // short-lived presigned S3 URL for PDF viewer
  const [isFetchingPdfUrl, setIsFetchingPdfUrl] = useState(false);
  const [duplicateCandidates, setDuplicateCandidates] = useState({ customers: [], policies: [] });
  const [selectedCustomerAction, setSelectedCustomerAction] = useState('create_new');
  const [selectedExistingCustomerId, setSelectedExistingCustomerId] = useState('');


  const scrollToReviewSection = (sectionId) => {
    requestAnimationFrame(() => {
      document.getElementById(`review-${sectionId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // Policy KYC & Regulatory Documents State (Optional)
  const [policyDocsToUpload, setPolicyDocsToUpload] = useState({
    AADHAAR: null,
    PAN: null,
    RC: null,
    GST_CERTIFICATE: null
  });

  const handleSelectDoc = (type, file) => {
    if (!file) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    if (!allowed.includes(file.type) && !file.name.match(/\.(pdf|jpe?g|png)$/i)) {
      addToast('Only PDF, JPG, and PNG files are accepted', 'warning');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      addToast('File size must be under 15 MB', 'warning');
      return;
    }
    setPolicyDocsToUpload(prev => ({ ...prev, [type]: file }));
    addToast(`${file.name} attached for ${type}`, 'info');
  };

  const handleRemoveDoc = (type) => {
    setPolicyDocsToUpload(prev => ({ ...prev, [type]: null }));
  };

  // Editable Form State
  const [customerData, setCustomerData] = useState({
    title: '',
    name: '',
    mobile: '',
    email: '',
    dob: '',
    gender: '',
    pan: '',
    aadhaar: '',
    address: '',
    city: '',
    district: '',
    state: '',
    pincode: '',
    customerType: 'individual'
  });

  const [policyData, setPolicyData] = useState({
    insurer: '',
    productName: '',
    planName: '',
    policyNumber: '',
    insuranceType: 'health',
    insuranceSubtype: 'family_floater',
    businessType: 'new',
    policyType: 'Package Policy',
    issueDate: '',
    startDate: '',
    endDate: '',
    renewalDate: '',
    tenureYears: '1',
    sumAssured: '',
    basicPremium: '',
    gst: '',
    gstPercentage: '18',
    cess: '',
    discount: '',
    loading: '',
    finalPremium: '',
    installmentAmount: '',
    premiumFrequency: 'yearly',
    notes: ''
  });

  const [motorData, setMotorData] = useState({
    // Vehicle Details
    vehicleType: 'Private Car',
    vehicleCategory: 'Private Car',
    make: '',
    model: '',
    variant: '',
    subModel: '',
    fuelType: 'Petrol',
    cubicCapacity: '',
    seatingCapacity: '',
    numberOfTyres: '',
    vehicleColor: '',
    // Registration Details
    registrationNumber: '',
    registrationDate: '',
    registrationState: '',
    registrationCity: '',
    rtoCode: '',
    rtoName: '',
    zone: '',
    // Manufacturing Details
    manufacturingMonth: '',
    manufacturingYear: '',
    manufacturingDate: '',
    // Identification Numbers
    engineNumber: '',
    chassisNumber: '',
    vinNumber: '',
    identificationNumber: '',
    // Valuation & NCB
    idv: '',
    vehicleValue: '',
    currentNcbPercentage: '',
    previousNcbPercentage: '',
    ncbPercentage: '0',
    // Previous Policy
    previousPolicyAvailable: null,
    previousInsurer: '',
    previousPolicyNumber: '',
    previousPolicyStartDate: '',
    previousPolicyEndDate: '',
    previousPolicyType: '',
    previousNcb: '',
    previousIdv: '',
    // Third Party Policy
    activeTpInsurerName: '',
    activeTpPolicyNumber: '',
    activeTpPolicyStartDate: '',
    activeTpPolicyEndDate: '',
    tpPremium: '',
    // Financing
    financed: null,
    financierName: '',
    hypothecation: '',
    loanProvider: '',
    // Add-on flags
    addons: [],
    zeroDepreciation: false,
    engineProtection: false,
    roadsideAssistance: false,
    consumables: false,
    returnToInvoice: false,
    ncbProtector: false,
    tyreProtector: false,
    keyReplacement: false,
    personalBelongings: false,
    personalAccidentCover: false,
    // Premiums Breakdown
    ownDamagePremium: '',
    thirdPartyPremium: '',
    personalAccidentPremium: '',
    addonPremium: '',
    discount: '',
    loading: '',
    cess: ''
  });

  const [brokerData, setBrokerData] = useState({
    brokerAgency: '',
    agentName: '',
    subAgent: '',
    brokerCode: '',
    agentCode: ''
  });

  const [paymentData, setPaymentData] = useState({
    paymentStatus: 'completed',
    paymentMethod: 'Online',
    paymentDate: '',
    paymentAmount: '',
    transactionReference: '',
    receiptNumber: ''
  });

  const [healthDetails, setHealthDetails] = useState({
    roomRentLimit: '',
    icuLimit: '',
    coPayment: '',
    deductible: '',
    aggregateDeductible: '',
    preExistingWaitingPeriod: '',
    cumulativeBonus: '',
    restorationBenefit: ''
  });

  const [lifeDetails, setLifeDetails] = useState({
    uin: '',
    policyTermYears: '',
    premiumPaymentTermYears: '',
    deathBenefit: '',
    maturityDate: '',
    maturityBenefit: '',
    smokerStatus: 'non_smoker',
    accidentalDeathRider: '',
    criticalIllnessRider: '',
    fundName: '',
    unitsHeld: '',
    nav: '',
    totalFundValue: '',
    annuityAmount: ''
  });

  const [travelDetails, setTravelDetails] = useState({
    passportNumber: '',
    nationality: 'Indian',
    destinationCountry: '',
    tripDurationDays: '',
    medicalExpensesLimit: ''
  });

  const [propertyDetails, setPropertyDetails] = useState({
    propertyAddress: '',
    propertyType: 'flat',
    builtUpAreaSqFt: '',
    buildingSumInsured: '',
    contentsSumInsured: ''
  });

  const [nomineeData, setNomineeData] = useState({
    name: '',
    relation: 'Spouse',
    dob: '',
    share: 100
  });

  // Commission Tracking State (Manual internal CRM feature)
  const [commissionData, setCommissionData] = useState({
    commissionType: 'percentage', // 'percentage' | 'flat'
    commissionBasis: 'net_premium', // 'net_premium' | 'final_premium' | 'basic_premium' | 'od_premium' | 'other_premium'
    commissionPercentage: '',
    commissionAmount: '',
    flatAmount: '',
    commissionStatus: 'pending', // 'pending' | 'confirmed' | 'paid'
    remarks: ''
  });

  const getCommissionBasisAmount = () => {
    switch (commissionData.commissionBasis) {
      case 'final_premium':
        return Number(policyData.finalPremium || policyData.premium || 0);
      case 'basic_premium':
        return Number(policyData.basicPremium || (selectedType === 'motor' ? motorData.ownDamagePremium : 0) || 0);
      case 'od_premium':
        return Number(motorData.ownDamagePremium || policyData.basicPremium || 0);
      case 'other_premium':
        return Number(policyData.otherPremium || 0);
      case 'net_premium':
      default:
        return Number(policyData.netPremium || policyData.basicPremium || policyData.finalPremium || policyData.premium || 0);
    }
  };

  const getComputedCommissionAmount = () => {
    if (commissionData.commissionType === 'flat') {
      return Number(commissionData.flatAmount || commissionData.commissionAmount || 0);
    }
    const base = getCommissionBasisAmount();
    const pct = Number(commissionData.commissionPercentage || 0);
    return Math.round(base * (pct / 100) * 100) / 100;
  };

  const [insuredMembers, setInsuredMembers] = useState([]);

  // Field status tracking (e.g. 'extracted' | 'needs_review' | 'not_found')
  const [fieldStatuses, setFieldStatuses] = useState({});

  /**
   * Helper badge to clearly distinguish AI Extracted vs Manual vs Calculated vs Needs Review
   */
  const renderFieldBadge = (key, customLabel = null) => {
    const info = fieldStatuses[key];
    const state = (info?.state || 'NOT_DETECTED').toUpperCase();
    const source = info?.source;

    if (source === 'calculated') {
      return <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', backgroundColor: '#e0f2fe', color: '#0369a1', fontWeight: '600' }}>∑ Calculated</span>;
    }
    if (state === 'EXPLICITLY_EXTRACTED' || state === 'VALIDATED' || state === 'EXTRACTED') {
      return <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', backgroundColor: '#dcfce7', color: '#15803d', fontWeight: '600' }}>✓ AI Extracted</span>;
    }
    if (state === 'LOW_CONFIDENCE' || state === 'NEEDS_REVIEW') {
      return <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', backgroundColor: '#fef3c7', color: '#b45309', fontWeight: '600' }}>⚠ Needs Review</span>;
    }
    if (state === 'INVALID_VALUE') {
      return <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', backgroundColor: '#fee2e2', color: '#b91c1c', fontWeight: '600' }}>✕ Invalid</span>;
    }
    if (state === 'CONFLICT') {
      return <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', backgroundColor: '#ffedd5', color: '#c2410c', fontWeight: '600' }}>⚡ Conflict</span>;
    }
    if (customLabel) {
      return <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', backgroundColor: '#f1f5f9', color: '#64748b', fontWeight: '500' }}>{customLabel}</span>;
    }
    return <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', backgroundColor: '#f8fafc', color: '#94a3b8', fontWeight: '500' }}>○ Not Detected</span>;
  };

  /**
   * Fetches a short-lived presigned URL from backend to display the PDF in the browser.
   * This keeps the S3 bucket private — no direct public S3 URL is ever used in the iframe.
   */
  const fetchPresignedPdfUrl = async (docId) => {
    if (!docId) return;
    setIsFetchingPdfUrl(true);
    try {
      const res = await apiClient.get(`/agencies/${agencyId}/ocr/${docId}/view-url`);
      const urlData = res.data?.data || res.data || res;
      if (urlData?.url) {
        setPresignedPdfUrl(urlData.url);
      }
    } catch (err) {
      console.warn('[PolicyPdfUploadModal] Could not fetch presigned PDF URL:', err.message);
    } finally {
      setIsFetchingPdfUrl(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 15 * 1024 * 1024) {
        addToast('File size exceeds 15MB limit', 'danger');
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleUploadAndExtract = async () => {
    if (!selectedFile) {
      addToast('Please select a Policy PDF to upload', 'warning');
      return;
    }

    setIsProcessing(true);
    setStep('extracting');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (selectedSubtype) {
        formData.append('subtype', selectedSubtype);
      }

      const res = await apiClient.post(`/agencies/${agencyId}/ocr/extract-pdf`, formData);
      const data = res.data?.data || res.data || res;
      applyExtractionResult(data);
    } catch (err) {
      console.error('OCR Extraction error:', err);
      addToast(err.message || 'Failed to extract policy data from PDF', 'danger');
      setStep('select_or_upload');
    } finally {
      setIsProcessing(false);
    }
  };

  const applyExtractionResult = (data) => {
    try {
      const newDocId = data.documentId;
      setDocumentId(newDocId);
      setBlobUrl(data.blobUrl || null);
      setClassification(data.classification || null);
      setPipelineMetrics(data.extractedData?.metrics || data.metrics || null);
      setDuplicateCandidates(data.duplicateCandidates || { customers: [], policies: [] });

      // Fetch presigned URL for secure PDF viewing
      if (newDocId) {
        fetchPresignedPdfUrl(newDocId);
      }

      const ext = data.extractedData?.extractedData || data.extractedData || {};
      const extCust = ext.customer || {};
      const extPol = ext.policy || {};
      const extPrem = ext.premium || {};
      const extMot = ext.motor || {};
      const extNom = ext.nominee || {};
      const extBroker = ext.brokerDetails || {};
      const extPayment = ext.paymentDetails || {};
      const extHealth = ext.healthDetails || {};
      const extLife = ext.lifeDetails || {};
      const extTravel = ext.travelDetails || {};
      const extProperty = ext.propertyDetails || {};

      const detectedSubtype = data.classification?.effectiveSubtype || selectedSubtype || 'car';
      const detectedType = data.classification?.effectiveType || selectedType || 'motor';

      setSelectedType(detectedType);
      setSelectedSubtype(detectedSubtype);

      // Track field statuses for review indicators
      const statuses = {};
      const recordStatus = (key, fieldObj) => {
        if (!fieldObj) {
          statuses[key] = { state: 'not_found', confidence: null, source: 'document' };
          return;
        }
        statuses[key] = {
          state: fieldObj.state || (fieldObj.value !== undefined && fieldObj.value !== null && fieldObj.value !== '' ? 'extracted' : 'not_found'),
          confidence: fieldObj.confidence || null,
          source: fieldObj.source || 'document'
        };
      };

      // Customer fields
      recordStatus('customer.name', extCust.name);
      recordStatus('customer.mobile', extCust.mobile);
      recordStatus('customer.email', extCust.email);
      recordStatus('customer.dob', extCust.dob);
      recordStatus('customer.pan', extCust.pan);
      recordStatus('customer.aadhaar', extCust.aadhaar);
      recordStatus('customer.address', extCust.address);
      recordStatus('customer.city', extCust.city);
      recordStatus('customer.district', extCust.district);
      recordStatus('customer.state', extCust.state);
      recordStatus('customer.pincode', extCust.pincode);

      // Policy fields
      recordStatus('policy.insurer', extPol.insurer);
      recordStatus('policy.policyNumber', extPol.policyNumber);
      recordStatus('policy.policyType', extPol.policyType);
      recordStatus('policy.productName', extPol.productName);
      recordStatus('policy.startDate', extPol.startDate);
      recordStatus('policy.endDate', extPol.endDate);
      recordStatus('policy.renewalDate', extPol.renewalDate);
      recordStatus('policy.sumAssured', extPol.sumAssured);
      recordStatus('premium.finalPremium', extPrem.finalPremium);
      recordStatus('premium.basicPremium', extPrem.basicPremium);
      recordStatus('premium.gst', extPrem.gst);

      // Motor fields
      if (extMot) {
        recordStatus('motor.registrationNumber', extMot.registrationNumber);
        recordStatus('motor.make', extMot.make);
        recordStatus('motor.model', extMot.model);
        recordStatus('motor.variant', extMot.variant);
        recordStatus('motor.fuelType', extMot.fuelType);
        recordStatus('motor.engineNumber', extMot.engineNumber);
        recordStatus('motor.chassisNumber', extMot.chassisNumber);
        recordStatus('motor.manufacturingYear', extMot.manufacturingYear);
        recordStatus('motor.idv', extMot.idv);
        recordStatus('motor.ncb', extMot.ncb);
        recordStatus('motor.ownDamagePremium', extMot.ownDamagePremium);
        recordStatus('motor.thirdPartyPremium', extMot.thirdPartyPremium);
      }

      setFieldStatuses(statuses);

      // Populate form fields with extracted data
      setCustomerData({
        title: extCust.title?.value || '',
        name: extCust.name?.value || '',
        mobile: extCust.mobile?.value ? String(extCust.mobile.value).replace(/\D/g, '').slice(-10) : '',
        email: extCust.email?.value || '',
        dob: extCust.dob?.value ? extCust.dob.value.slice(0, 10) : '',
        gender: extCust.gender?.value || '',
        pan: extCust.pan?.value || '',
        aadhaar: extCust.aadhaar?.value || '',
        address: extCust.address?.value || '',
        city: extCust.city?.value || '',
        district: extCust.district?.value || '',
        state: extCust.state?.value || '',
        pincode: extCust.pincode?.value || '',
        customerType: 'individual'
      });

      setPolicyData({
        insurer: extPol.insurer?.value || extPol.insuranceCompany?.value || '',
        productName: extPol.productName?.value || '',
        planName: extPol.planName?.value || '',
        policyNumber: extPol.policyNumber?.value || '',
        insuranceType: detectedType,
        insuranceSubtype: detectedSubtype,
        businessType: extPol.businessType?.value || 'new',
        policyType: extPol.policyType?.value || 'Package Policy',
        issueDate: extPol.issueDate?.value ? extPol.issueDate.value.slice(0, 10) : '',
        startDate: extPol.startDate?.value ? extPol.startDate.value.slice(0, 10) : '',
        endDate: extPol.endDate?.value ? extPol.endDate.value.slice(0, 10) : '',
        renewalDate: extPol.renewalDate?.value ? extPol.renewalDate.value.slice(0, 10) : (extPol.endDate?.value ? extPol.endDate.value.slice(0, 10) : ''),
        premiumDueDate: extPol.premiumDueDate?.value ? extPol.premiumDueDate.value.slice(0, 10) : '',
        sumAssured: extPol.sumAssured?.value || '',
        basicPremium: extPrem.basicPremium?.value || '',
        gst: extPrem.gst?.value || '',
        finalPremium: extPrem.finalPremium?.value || '',
        premium: extPrem.finalPremium?.value || '',
        premiumFrequency: extPrem.premiumFrequency?.value || 'yearly',
        notes: 'AI-extracted policy via Docling / Subtype LLM Parser'
      });

      if (extMot) {
        const selectedAddonNames = new Set(
          (extMot.addons || [])
            .filter((addon) => addon?.selected)
            .map((addon) => String(addon.name || '').toLowerCase())
        );
        const hasSelectedAddon = (...names) => names.some((name) =>
          Array.from(selectedAddonNames).some((selected) => selected.includes(name))
        );
        const normalizedMotorPolicyType = (() => {
          const value = String(extPol.policyType?.value || '').toLowerCase();
          if (value.includes('own damage') || value.includes('od only') || value.includes('standalone')) return 'own_damage';
          if (value.includes('third party')) return 'third_party';
          if (value.includes('bundled')) return 'bundled';
          if (value.includes('comprehensive') || value.includes('package')) return 'comprehensive';
          return extPol.policyType?.value || 'comprehensive';
        })();
        const normalizedBusinessType = (() => {
          const value = String(extPol.businessType?.value || '').toLowerCase();
          if (value.includes('renew') || value.includes('rollover')) return 'renewal';
          if (value.includes('break')) return 'break_in';
          if (value.includes('endorse')) return 'endorsement';
          return value.includes('new') ? 'new' : 'new';
        })();

        setPolicyData((current) => ({
          ...current,
          policyType: normalizedMotorPolicyType,
          businessType: normalizedBusinessType
        }));

        setMotorData({
          registrationNumber: extMot.registrationNumber?.value || '',
          vehicleType: extMot.vehicleType?.value || 'Private Car',
          vehicleCategory: extMot.vehicleCategory?.value || extMot.vehicleType?.value || 'Private Car',
          make: extMot.make?.value || '',
          model: extMot.model?.value || '',
          variant: extMot.variant?.value || '',
          subModel: extMot.subModel?.value || '',
          idv: extMot.idv?.value || '',
          ncbPercentage: extMot.ncb?.value !== undefined ? String(extMot.ncb.value) : '0',
          fuelType: extMot.fuelType?.value || 'Petrol',
          cubicCapacity: extMot.cubicCapacity?.value || '',
          seatingCapacity: extMot.seatingCapacity?.value || '',
          numberOfTyres: extMot.numberOfTyres?.value || '',
          vehicleColor: extMot.vehicleColor?.value || '',
          engineNumber: extMot.engineNumber?.value || '',
          chassisNumber: extMot.chassisNumber?.value || '',
          manufacturingYear: extMot.manufacturingYear?.value || '',
          manufacturingMonth: extMot.manufacturingMonth?.value || '',
          registrationDate: extMot.registrationDate?.value ? extMot.registrationDate.value.slice(0, 10) : '',
          registrationState: extMot.registrationState?.value || '',
          rtoCode: extMot.rtoCode?.value || '',
          rtoName: extMot.rtoName?.value || '',
          zone: extMot.zone?.value || '',
          previousInsurer: extMot.previousInsurer?.value || '',
          previousPolicyNumber: extMot.previousPolicyNumber?.value || '',
          previousPolicyType: extMot.previousPolicyType?.value || '',
          previousPolicyStartDate: extMot.previousPolicyStartDate?.value ? extMot.previousPolicyStartDate.value.slice(0, 10) : '',
          previousPolicyEndDate: extMot.previousPolicyEndDate?.value ? extMot.previousPolicyEndDate.value.slice(0, 10) : '',
          activeTpInsurerName: extMot.activeTpInsurerName?.value || '',
          activeTpPolicyNumber: extMot.activeTpPolicyNumber?.value || '',
          activeTpPolicyStartDate: extMot.activeTpPolicyStartDate?.value ? extMot.activeTpPolicyStartDate.value.slice(0, 10) : '',
          activeTpPolicyEndDate: extMot.activeTpPolicyEndDate?.value ? extMot.activeTpPolicyEndDate.value.slice(0, 10) : '',
          financed: extMot.financed?.value || null,
          financierName: extMot.financierName?.value || '',
          loanProvider: extMot.financierName?.value || '',
          ownDamagePremium: extMot.ownDamagePremium?.value || '',
          thirdPartyPremium: extMot.thirdPartyPremium?.value || '',
          addons: extMot.addons || [],
          zeroDepreciation: Boolean(extMot.zeroDepreciation?.value) || hasSelectedAddon('zero depreciation', 'nil depreciation'),
          engineProtection: Boolean(extMot.engineProtection?.value) || hasSelectedAddon('engine protector', 'engine and gearbox'),
          roadsideAssistance: Boolean(extMot.roadsideAssistance?.value) || hasSelectedAddon('road side assistance', 'roadside assistance', 'rsa'),
          consumables: Boolean(extMot.consumables?.value) || hasSelectedAddon('consumables'),
          returnToInvoice: Boolean(extMot.returnToInvoice?.value) || hasSelectedAddon('return to invoice'),
          ncbProtector: Boolean(extMot.ncbProtector?.value) || hasSelectedAddon('ncb protector'),
          tyreProtector: Boolean(extMot.tyreProtector?.value) || hasSelectedAddon('tyre protector'),
          keyReplacement: Boolean(extMot.keyReplacement?.value) || hasSelectedAddon('key replacement', 'loss of key'),
          personalBelongings: Boolean(extMot.personalBelongings?.value) || hasSelectedAddon('personal belongings'),
          personalAccidentCover: Boolean(extMot.personalAccidentCover?.value) || hasSelectedAddon('personal accident')
        });
      }

      if (extBroker) {
        setBrokerData({
          brokerName: extBroker.brokerName?.value || '',
          brokerCode: extBroker.brokerCode?.value || '',
          branch: extBroker.branch?.value || '',
          relationshipManager: extBroker.relationshipManager?.value || ''
        });
      }

      if (extPayment) {
        setPaymentData({
          paymentStatus: extPayment.paymentStatus?.value || 'completed',
          paymentMethod: extPayment.paymentMethod?.value || 'Online',
          paymentDate: extPayment.paymentDate?.value ? extPayment.paymentDate.value.slice(0, 10) : '',
          paymentAmount: extPayment.paymentAmount?.value || '',
          transactionReference: extPayment.transactionReference?.value || '',
          receiptNumber: extPayment.receiptNumber?.value || ''
        });
      }

      if (extHealth) {
        setHealthDetails({
          roomRentLimit: extHealth.roomRentLimit?.value || '',
          icuLimit: extHealth.icuLimit?.value || '',
          coPayment: extHealth.coPayment?.value || '',
          deductible: extHealth.deductible?.value || '',
          aggregateDeductible: extHealth.aggregateDeductible?.value || '',
          preExistingWaitingPeriod: extHealth.preExistingWaitingPeriod?.value || '',
          cumulativeBonus: extHealth.cumulativeBonus?.value || '',
          restorationBenefit: extHealth.restorationBenefit?.value || ''
        });
      }

      if (extLife) {
        setLifeDetails({
          uin: extLife.uin?.value || '',
          policyTermYears: extLife.policyTermYears?.value || '',
          premiumPaymentTermYears: extLife.premiumPaymentTermYears?.value || '',
          deathBenefit: extLife.deathBenefit?.value || '',
          maturityDate: extLife.maturityDate?.value ? extLife.maturityDate.value.slice(0, 10) : '',
          maturityBenefit: extLife.maturityBenefit?.value || '',
          smokerStatus: extLife.smokerStatus?.value || 'non_smoker',
          accidentalDeathRider: extLife.accidentalDeathRider?.value || '',
          criticalIllnessRider: extLife.criticalIllnessRider?.value || '',
          fundName: extLife.fundName?.value || '',
          unitsHeld: extLife.unitsHeld?.value || '',
          nav: extLife.nav?.value || '',
          totalFundValue: extLife.totalFundValue?.value || '',
          annuityAmount: extLife.annuityAmount?.value || ''
        });
      }

      if (extTravel) {
        setTravelDetails({
          passportNumber: extTravel.passportNumber?.value || '',
          nationality: 'Indian',
          destinationCountry: extTravel.destinationCountry?.value || '',
          tripDurationDays: extTravel.tripDurationDays?.value || '',
          medicalExpensesLimit: extTravel.medicalExpensesLimit?.value || ''
        });
      }

      if (extProperty) {
        setPropertyDetails({
          propertyAddress: extProperty.propertyAddress?.value || '',
          propertyType: 'flat',
          builtUpAreaSqFt: extProperty.builtUpAreaSqFt?.value || '',
          buildingSumInsured: extProperty.buildingSumInsured?.value || '',
          contentsSumInsured: extProperty.contentsSumInsured?.value || ''
        });
      }

      if (extNom) {
        setNomineeData({
          name: extNom.name?.value || '',
          relation: extNom.relationship?.value || 'Spouse',
          dob: extNom.dob?.value ? extNom.dob.value.slice(0, 10) : '',
          share: extNom.share?.value || 100
        });
      }

      const memberCandidates = ext.insuredMembers || extHealth.members || ext.members || [];
      if (Array.isArray(memberCandidates) && memberCandidates.length > 0) {
        setInsuredMembers(memberCandidates);
      }

      // Default duplicate selection
      if (data.duplicateCandidates?.customers?.length > 0) {
        setSelectedCustomerAction('attach_existing');
        setSelectedExistingCustomerId(data.duplicateCandidates.customers[0]._id || data.duplicateCandidates.customers[0].id);
      } else {
        setSelectedCustomerAction('create_new');
      }

      setStep('review');
    } catch (err) {
      console.error('OCR Extraction error:', err);
      addToast(err.message || 'Failed to extract policy data from PDF', 'danger');
      setStep('select_or_upload');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubtypeChange = (newSubtype) => {
    setSelectedSubtype(newSubtype);
    const cfg = getSubtypeConfig(newSubtype);
    if (cfg) setSelectedType(cfg.type);
    setPolicyData(prev => ({ ...prev, insuranceSubtype: newSubtype, insuranceType: cfg ? cfg.type : prev.insuranceType }));
    setIsChangingSubtype(false);
    addToast(`Schema updated to ${cfg ? cfg.subtypeName : newSubtype}`, 'info');
  };

  const handleConfirmAndSave = async () => {
    if (!policyData.policyNumber?.trim()) {
      addToast('Policy Number is required before saving. Please enter the policy number.', 'warning');
      scrollToReviewSection('policy');
      return;
    }
    if (!policyData.finalPremium && !policyData.premium) {
      addToast('Total Premium is required before saving. Please enter the premium amount.', 'warning');
      scrollToReviewSection('premium');
      return;
    }
    if (selectedCustomerAction === 'create_new' && (!customerData.name?.trim() || !customerData.mobile?.trim())) {
      addToast('Customer Name and 10-digit Mobile are required before saving. Check Customer Info tab.', 'warning');
      scrollToReviewSection('customer');
      return;
    }

    setIsConfirming(true);
    try {
      const payload = {
        customerAction: selectedCustomerAction,
        existingCustomerId: selectedCustomerAction !== 'create_new' ? selectedExistingCustomerId : undefined,
        insuranceType: selectedType,
        insuranceSubtype: selectedSubtype,
        customerData,
        policyData: {
          ...policyData,
          insuranceType: selectedType,
          insuranceSubtype: selectedSubtype,
          sumAssured: policyData.sumAssured ? Number(policyData.sumAssured) : undefined,
          basicPremium: policyData.basicPremium ? Number(policyData.basicPremium) : undefined,
          gst: policyData.gst ? Number(policyData.gst) : undefined,
          finalPremium: policyData.finalPremium ? Number(policyData.finalPremium) : Number(policyData.premium)
        },
        motorData: selectedType === 'motor' ? motorData : undefined,
        brokerDetails: brokerData,
        paymentDetails: paymentData,
        commissionData: {
          commissionType: commissionData.commissionType,
          commissionBasis: commissionData.commissionBasis,
          commissionPercentage: Number(commissionData.commissionPercentage) || 0,
          commissionAmount: getComputedCommissionAmount(),
          flatAmount: Number(commissionData.flatAmount) || 0,
          commissionStatus: commissionData.commissionStatus,
          remarks: commissionData.remarks
        },
        healthDetails: selectedType === 'health' ? healthDetails : undefined,
        lifeDetails: selectedType === 'life' ? lifeDetails : undefined,
        travelDetails: selectedSubtype === 'travel' ? travelDetails : undefined,
        propertyDetails: selectedSubtype === 'home_property' ? propertyDetails : undefined,
        nomineeData,
        insuredMembers: currentSubtypeSchema.entities.hasMembers ? insuredMembers : []
      };

      const confirmRes = await apiClient.post(`/agencies/${agencyId}/ocr/${documentId}/confirm-policy`, payload);
      const createdPolicy = confirmRes?.data?.data?.policy || confirmRes?.data?.policy;
      const createdPolicyId = createdPolicy?._id;

      // Upload optional KYC documents if any were attached by agent
      const docsToUploadEntries = Object.entries(policyDocsToUpload).filter(([_, file]) => !!file);
      let uploadedDocsCount = 0;

      if (createdPolicyId && docsToUploadEntries.length > 0) {
        for (const [docType, file] of docsToUploadEntries) {
          try {
            const formData = new FormData();
            formData.append('documentType', docType);
            formData.append('file', file);
            await apiClient.post(`/agencies/${agencyId}/insurance-policies/${createdPolicyId}/documents`, formData, {
              headers: { 'Content-Type': 'multipart/form-data' }
            });
            uploadedDocsCount++;
          } catch (uploadErr) {
            console.warn(`[KYC Upload] Failed to upload ${docType}:`, uploadErr.message);
            addToast(`Policy saved, but failed to upload ${docType}: ${uploadErr.response?.data?.message || uploadErr.message}`, 'warning');
          }
        }
      }

      addToast(
        uploadedDocsCount > 0
          ? `Policy successfully created and ${uploadedDocsCount} KYC document(s) uploaded!`
          : 'Policy successfully created and verified!',
        'success'
      );
      if (onSaveSuccess) onSaveSuccess();
      handleClose();
    } catch (err) {
      console.error('Confirm policy error:', err);
      addToast(err.response?.data?.message || err.message || 'Failed to save policy', 'danger');
    } finally {
      setIsConfirming(false);
    }
  };

  const handleClose = () => {
    setStep('select_or_upload');
    setSelectedFile(null);
    setDocumentId(null);
    setBlobUrl(null);
    setPresignedPdfUrl(null);
    setIsFetchingPdfUrl(false);
    setClassification(null);
    setPipelineMetrics(null);
    setPolicyDocsToUpload({
      AADHAAR: null,
      PAN: null,
      RC: null,
      GST_CERTIFICATE: null
    });
    onClose();
  };

  if (!isOpen) return null;

  const currentSubtypeSchema = getSubtypeSchema(selectedSubtype);
  const currentSubtypeConfig = getSubtypeConfig(selectedSubtype);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={resumeDocId ? "Review Policy Extraction Draft (AI OCR)" : "Upload Insurance Policy PDF (AI OCR & Extraction)"}
      maxWidth={step === 'review' ? 'min(1480px, calc(100vw - 32px))' : '640px'}
    >
      {/* ------------------------------------------------------------- */}
      {/* STEP 1: Select Type / Subtype & Choose PDF File */}
      {/* ------------------------------------------------------------- */}
      {step === 'select_or_upload' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Subtype Selector */}
          <div>
            <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--color-text-main)', marginBottom: '8px', display: 'block' }}>
              Select Insurance Product Category (or leave Auto-Detect)
            </label>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                  1. LINE OF BUSINESS (TYPE)
                </span>
                <select
                  className="select"
                  style={{ width: '100%', fontSize: '13px' }}
                  value={selectedType}
                  onChange={(e) => {
                    const newT = e.target.value;
                    setSelectedType(newT);
                    const found = INSURANCE_TAXONOMY.find(t => t.code === newT);
                    if (found && found.subtypes.length > 0) {
                      setSelectedSubtype(found.subtypes[0].code);
                    }
                  }}
                >
                  {INSURANCE_TAXONOMY.map(t => (
                    <option key={t.code} value={t.code}>{t.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                  2. PRODUCT SUBTYPE
                </span>
                <select
                  className="select"
                  style={{ width: '100%', fontSize: '13px' }}
                  value={selectedSubtype}
                  onChange={(e) => handleSubtypeChange(e.target.value)}
                >
                  {INSURANCE_TAXONOMY.find(t => t.code === selectedType)?.subtypes.map(st => (
                    <option key={st.code} value={st.code}>{st.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Drag & Drop Upload Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: '2px dashed var(--color-accent-border, #bfdbfe)',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--color-accent-subtle, #eff6ff)',
              padding: '36px 20px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,application/pdf"
              style={{ display: 'none' }}
            />

            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              backgroundColor: '#ffffff',
              color: 'var(--color-accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 12px auto',
              boxShadow: 'var(--shadow-sm)'
            }}>
              <UploadCloud size={24} />
            </div>

            <h3 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--color-text-main)' }}>
              {selectedFile ? selectedFile.name : 'Click or Drag Policy PDF Schedule here'}
            </h3>
            
            <p style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
              {selectedFile ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB • Ready for AI extraction` : 'Supports multi-page policy schedules (Tata AIG, HDFC ERGO, Star Health, ICICI, LIC, etc.)'}
            </p>
          </div>

          {/* Features highlight */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '10px',
            padding: '12px 14px',
            backgroundColor: 'var(--color-bg)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-border)',
            fontSize: '11.5px',
            color: 'var(--color-text-body)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={14} style={{ color: 'var(--color-accent)' }} />
              <span>Subtype-Specific Extraction</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Users size={14} style={{ color: '#15803d' }} />
              <span>Multi-Member Family Parser</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Car size={14} style={{ color: '#b45309' }} />
              <span>Motor IDV / NCB & Add-ons</span>
            </div>
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button className="btn btn-secondary" onClick={handleClose}>Cancel</button>
            <button
              className="btn btn-primary"
              disabled={!selectedFile || isProcessing}
              onClick={handleUploadAndExtract}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--color-accent)' }}
            >
              <UploadCloud size={15} />
              <span>Extract Policy Data</span>
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* STEP 2: Extraction Progress */}
      {/* ------------------------------------------------------------- */}
      {step === 'extracting' && (
        <div style={{ padding: '48px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          <Loader size={36} className="animate-spin" style={{ color: 'var(--color-accent)' }} />
          <div>
            <h3 style={{ fontSize: '17px', fontWeight: '700', color: 'var(--color-text-main)' }}>
              Extracting Policy Details
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginTop: '4px', maxWidth: '460px' }}>
              Reading native PDF text, validating policy fields, and completing the Groq review pass...
            </p>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* STEP 3: Split Human Review Interface */}
      {/* ------------------------------------------------------------- */}
      {step === 'review' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          
          {/* Classification & Subtype Banner */}
          <div style={{
            padding: '10px 16px',
            backgroundColor: classification?.isValid ? '#f0f9ff' : '#fafafa',
            borderRadius: 'var(--radius-md)',
            border: `1px solid ${classification?.isValid ? '#bae6fd' : '#e2e8f0'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '10.5px', padding: '2px 7px', borderRadius: '4px', backgroundColor: '#e0f2fe', color: '#0369a1', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {pipelineMetrics?.llm_provider === 'gemini' ? 'Native Text + Gemini Fallback' : pipelineMetrics?.llm_provider === 'groq' ? 'Native Text + Groq' : pipelineMetrics?.llm_called || pipelineMetrics?.llmCalled ? 'Native Text + AI Review' : pipelineMetrics ? 'Native Text Extracted' : 'Extraction Complete'}
              </span>
              {/* Only show insurer badge if it was actually detected */}
              {classification?.detectedInsurer && classification.detectedInsurer !== 'General Insurance' && (
                <span className="badge badge-info" style={{ fontWeight: '700', fontSize: '11px' }}>
                  {classification.detectedInsurer}
                </span>
              )}
              <span style={{ fontSize: '13px', color: '#0369a1', fontWeight: '600' }}>
                {classification?.isValid
                  ? <>Detected Subtype: <strong>{currentSubtypeConfig?.subtypeName || selectedSubtype}</strong></>
                  : <span style={{ color: '#64748b' }}>Classification pending — please verify subtype</span>
                }
              </span>
              {/* Only show confidence when classification is valid and has real data */}
              {classification?.isValid && typeof classification?.confidence === 'number' && (
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                  ({Math.round(classification.confidence * 100)}% confidence)
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {isChangingSubtype ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <select
                    className="select"
                    style={{ fontSize: '12px', padding: '3px 8px' }}
                    value={selectedSubtype}
                    onChange={(e) => handleSubtypeChange(e.target.value)}
                  >
                    {INSURANCE_TAXONOMY.flatMap(t => t.subtypes).map(st => (
                      <option key={st.code} value={st.code}>{st.name}</option>
                    ))}
                  </select>
                  <button className="btn btn-secondary btn-sm" onClick={() => setIsChangingSubtype(false)}>Done</button>
                </div>
              ) : (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setIsChangingSubtype(true)}
                  style={{ fontSize: '11.5px', padding: '3px 8px' }}
                >
                  Change Subtype
                </button>
              )}

              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={isConfirming}
                onClick={handleConfirmAndSave}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: 'var(--color-accent)',
                  fontWeight: '700',
                  fontSize: '12px',
                  padding: '6px 14px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}
              >
                <CheckCircle2 size={15} />
                <span>{isConfirming ? 'Uploading Policy...' : 'Save & Upload Policy'}</span>
              </button>
            </div>
          </div>

          {/* Duplicate Customer Match Banner */}
          {duplicateCandidates?.customers?.length > 0 && (
            <div style={{
              padding: '10px 14px',
              backgroundColor: '#fffbeb',
              borderRadius: 'var(--radius-md)',
              border: '1px solid #fef08a',
              fontSize: '12.5px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#b45309', fontWeight: '600' }}>
                  <AlertTriangle size={15} />
                  <span>Existing Customer Match Found in CRM</span>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '12px' }}>
                    <input
                      type="radio"
                      name="custAction"
                      checked={selectedCustomerAction === 'attach_existing'}
                      onChange={() => setSelectedCustomerAction('attach_existing')}
                    />
                    <span>Attach to Existing</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '12px' }}>
                    <input
                      type="radio"
                      name="custAction"
                      checked={selectedCustomerAction === 'create_new'}
                      onChange={() => setSelectedCustomerAction('create_new')}
                    />
                    <span>Create Separate New</span>
                  </label>
                </div>
              </div>

              {selectedCustomerAction === 'attach_existing' && (
                <div style={{ fontSize: '12px', color: '#92400e' }}>
                  Attaching to: <strong>{duplicateCandidates.customers[0].name}</strong> ({duplicateCandidates.customers[0].mobile || duplicateCandidates.customers[0].email})
                </div>
              )}
            </div>
          )}

          {/* Duplicate Policy Number Warning */}
          {duplicateCandidates?.policies?.length > 0 && (
            <div style={{
              padding: '8px 12px',
              backgroundColor: '#fef2f2',
              borderRadius: 'var(--radius-md)',
              border: '1px solid #fecaca',
              color: '#b91c1c',
              fontSize: '12.5px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <XCircle size={15} />
              <span>Warning: Policy #{policyData.policyNumber} already exists in database.</span>
            </div>
          )}

          {/* Post-Extraction KYC Document Prompt Banner (Optional) */}
          <div style={{
            padding: '10px 14px',
            backgroundColor: '#eff6ff',
            borderRadius: 'var(--radius-md)',
            border: '1px solid #bfdbfe',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileCheck size={18} style={{ color: '#2563eb', flexShrink: 0 }} />
              <div>
                <span style={{ fontSize: '12.5px', fontWeight: '700', color: '#1e40af' }}>
                  Policy Details Extracted!
                </span>
                <span style={{ fontSize: '12px', color: '#1e3a8a', marginLeft: '6px' }}>
                  Option to attach Aadhaar, PAN, RC, or GST Certificate now — <em>strictly optional</em>.
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => scrollToReviewSection('documents')}
                style={{ fontSize: '11.5px', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                <UploadCloud size={13} />
                <span>{Object.values(policyDocsToUpload).some(Boolean) ? `Docs Attached (${Object.values(policyDocsToUpload).filter(Boolean).length})` : 'Upload Docs (Optional)'}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => scrollToReviewSection('customer')}
                style={{ fontSize: '11.5px', padding: '4px 8px' }}
              >
                Skip Docs
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ padding: '10px 14px', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <FileText size={17} style={{ color: 'var(--color-accent)', flexShrink: 0 }} />
                <span style={{ fontSize: '12.5px', fontWeight: '600', color: 'var(--color-text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedFile?.name || 'Policy document'}</span>
              </div>
              {isFetchingPdfUrl ? (
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}><Loader size={13} className="animate-spin" /> Preparing PDF…</span>
              ) : presignedPdfUrl ? (
                <a href={presignedPdfUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-accent)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: '600', whiteSpace: 'nowrap' }}><ExternalLink size={13} /> Open PDF</a>
              ) : null}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', backgroundColor: '#ffffff' }}>
              <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--color-border)', backgroundColor: 'var(--color-bg)' }}>
                <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-text-main)' }}>Complete extraction review</div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', marginTop: '2px' }}>All extracted details are below in one scrollable form. Review each section and edit only what needs correction.</div>
              </div>

              <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '26px' }}>
                
                {/* 1. Customer Information */}
                {(
                  <div id="review-customer" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', scrollMarginTop: '12px' }}>
                    <div style={{ gridColumn: 'span 2', paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--color-text-main)' }}>1. Customer information</h3>
                    </div>
                    <div style={{ gridColumn: 'span 2' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Customer / Proposer Full Name *
                        </label>
                        {renderFieldBadge('customer.name')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={customerData.name || ''}
                        onChange={(e) => {
                          const newName = e.target.value;
                          let autoGender = customerData.gender;
                          let autoTitle = customerData.title;
                          const nameMatch = newName.trim().match(/^(mr|mrs|ms|miss|shri|smt|master)\b\.?\s*/i);
                          if (nameMatch) {
                            const prefix = nameMatch[1].toLowerCase();
                            if (['mr', 'shri', 'master'].includes(prefix)) {
                              autoGender = 'male';
                              if (!autoTitle || autoTitle === 'Mrs.' || autoTitle === 'Ms.') autoTitle = 'Mr.';
                            } else if (['mrs', 'ms', 'miss', 'smt'].includes(prefix)) {
                              autoGender = 'female';
                              if (!autoTitle || autoTitle === 'Mr.') autoTitle = 'Mrs.';
                            }
                          }
                          setCustomerData({ ...customerData, name: newName, gender: autoGender, title: autoTitle });
                        }}
                        placeholder="e.g. Rahul Sharma / ABC Logistics Pvt Ltd"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Customer Type
                        </label>
                        {renderFieldBadge('customer.customerType')}
                      </div>
                      <select
                        className="select"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={customerData.customerType || 'individual'}
                        onChange={(e) => setCustomerData({ ...customerData, customerType: e.target.value })}
                      >
                        <option value="individual">Individual</option>
                        <option value="corporate">Corporate / Commercial</option>
                      </select>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Title / Salutation
                        </label>
                        {renderFieldBadge('customer.title')}
                      </div>
                      <select
                        className="select"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={customerData.title || (customerData.gender === 'female' ? 'Mrs.' : 'Mr.')}
                        onChange={(e) => {
                          const newTitle = e.target.value;
                          const cleanT = newTitle.toLowerCase().replace(/\./g, '').trim();
                          let autoGender = customerData.gender;
                          if (['mr', 'shri', 'master'].includes(cleanT)) {
                            autoGender = 'male';
                          } else if (['mrs', 'ms', 'miss', 'smt'].includes(cleanT)) {
                            autoGender = 'female';
                          }
                          setCustomerData({ ...customerData, title: newTitle, gender: autoGender });
                        }}
                      >
                        <option value="Mr.">Mr.</option>
                        <option value="Mrs.">Mrs.</option>
                        <option value="Ms.">Ms.</option>
                        <option value="Dr.">Dr.</option>
                        <option value="M/s">M/s (Company)</option>
                      </select>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Mobile Number *
                        </label>
                        {renderFieldBadge('customer.mobile')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={customerData.mobile || ''}
                        onChange={(e) => setCustomerData({ ...customerData, mobile: e.target.value })}
                        placeholder="10-digit mobile"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Email Address
                        </label>
                        {renderFieldBadge('customer.email')}
                      </div>
                      <input
                        type="email"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={customerData.email || ''}
                        onChange={(e) => setCustomerData({ ...customerData, email: e.target.value })}
                        placeholder="name@example.com"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          PAN Card Number
                        </label>
                        {renderFieldBadge('customer.pan')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={customerData.pan || ''}
                        onChange={(e) => setCustomerData({ ...customerData, pan: e.target.value.toUpperCase() })}
                        placeholder="ABCDE1234F"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Date of Birth
                        </label>
                        {renderFieldBadge('customer.dob')}
                      </div>
                      <input
                        type="date"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={customerData.dob || ''}
                        onChange={(e) => setCustomerData({ ...customerData, dob: e.target.value })}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Gender
                        </label>
                        {renderFieldBadge('customer.gender')}
                      </div>
                      <select
                        className="select"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={(customerData.gender || '').toLowerCase()}
                        onChange={(e) => {
                          const newGender = e.target.value;
                          let autoTitle = customerData.title;
                          if (newGender === 'male' && (!autoTitle || autoTitle === 'Mrs.' || autoTitle === 'Ms.')) {
                            autoTitle = 'Mr.';
                          } else if (newGender === 'female' && (!autoTitle || autoTitle === 'Mr.')) {
                            autoTitle = 'Mrs.';
                          }
                          setCustomerData({ ...customerData, gender: newGender, title: autoTitle });
                        }}
                      >
                        <option value="">-- Select Gender --</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Aadhaar Number
                        </label>
                        {renderFieldBadge('customer.aadhaar')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={customerData.aadhaar || ''}
                        onChange={(e) => setCustomerData({ ...customerData, aadhaar: e.target.value })}
                        placeholder="12-digit Aadhaar"
                      />
                    </div>

                    <div style={{ gridColumn: 'span 2' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Residential / Postal Address
                        </label>
                        {renderFieldBadge('customer.address')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={customerData.address || ''}
                        onChange={(e) => setCustomerData({ ...customerData, address: e.target.value })}
                        placeholder="Flat / House No, Street, Landmark"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          City / District
                        </label>
                        {renderFieldBadge('customer.city')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          className="input"
                          style={{ flex: 1, fontSize: '13px' }}
                          placeholder="City"
                          value={customerData.city || ''}
                          onChange={(e) => setCustomerData({ ...customerData, city: e.target.value })}
                        />
                        <input
                          type="text"
                          className="input"
                          style={{ flex: 1, fontSize: '13px' }}
                          placeholder="District"
                          value={customerData.district || ''}
                          onChange={(e) => setCustomerData({ ...customerData, district: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          State & PIN
                        </label>
                        {renderFieldBadge('customer.state')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          className="input"
                          style={{ flex: 1, fontSize: '13px' }}
                          placeholder="State"
                          value={customerData.state || ''}
                          onChange={(e) => setCustomerData({ ...customerData, state: e.target.value })}
                        />
                        <input
                          type="text"
                          className="input"
                          style={{ width: '90px', fontSize: '13px' }}
                          placeholder="Pincode"
                          value={customerData.pincode || ''}
                          onChange={(e) => setCustomerData({ ...customerData, pincode: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. Vehicle Details (For Motor) */}
                {selectedType === 'motor' && (
                  <div id="review-vehicle" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', scrollMarginTop: '12px' }}>
                    <div style={{ gridColumn: 'span 2', paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--color-text-main)' }}>2. Vehicle details</h3>
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Vehicle Registration No. *
                        </label>
                        {renderFieldBadge('motor.registrationNumber')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px', fontWeight: '700', textTransform: 'uppercase' }}
                        value={motorData.registrationNumber || ''}
                        onChange={(e) => setMotorData({ ...motorData, registrationNumber: e.target.value.toUpperCase() })}
                        placeholder="MH02EK4921"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Vehicle Category / Type
                        </label>
                        {renderFieldBadge('motor.vehicleCategory')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={motorData.vehicleCategory || motorData.vehicleType || ''}
                        onChange={(e) => setMotorData({ ...motorData, vehicleCategory: e.target.value, vehicleType: e.target.value })}
                        placeholder="Private Car / 4 Wheeler"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Make & Model
                        </label>
                        {renderFieldBadge('motor.make')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          className="input"
                          placeholder="Make (e.g. Hyundai)"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.make || ''}
                          onChange={(e) => setMotorData({ ...motorData, make: e.target.value })}
                        />
                        <input
                          type="text"
                          className="input"
                          placeholder="Model (e.g. Creta)"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.model || ''}
                          onChange={(e) => setMotorData({ ...motorData, model: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Variant / Sub-Model
                        </label>
                        {renderFieldBadge('motor.variant')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          className="input"
                          placeholder="Variant (e.g. SX (O))"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.variant || ''}
                          onChange={(e) => setMotorData({ ...motorData, variant: e.target.value })}
                        />
                        <input
                          type="text"
                          className="input"
                          placeholder="Sub-model"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.subModel || ''}
                          onChange={(e) => setMotorData({ ...motorData, subModel: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Fuel Type & Engine CC
                        </label>
                        {renderFieldBadge('motor.fuelType')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <select
                          className="select"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.fuelType || 'petrol'}
                          onChange={(e) => setMotorData({ ...motorData, fuelType: e.target.value })}
                        >
                          <option value="petrol">Petrol</option>
                          <option value="diesel">Diesel</option>
                          <option value="cng">CNG</option>
                          <option value="electric">Electric</option>
                          <option value="hybrid">Hybrid</option>
                          <option value="lpg">LPG</option>
                        </select>
                        <input
                          type="number"
                          className="input"
                          placeholder="CC (e.g. 1497)"
                          style={{ width: '100px', fontSize: '13px' }}
                          value={motorData.cubicCapacity || ''}
                          onChange={(e) => setMotorData({ ...motorData, cubicCapacity: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Seats, Tyres & Color
                        </label>
                        {renderFieldBadge('motor.seatingCapacity')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="number"
                          className="input"
                          placeholder="Seats (5)"
                          style={{ width: '70px', fontSize: '13px' }}
                          value={motorData.seatingCapacity || ''}
                          onChange={(e) => setMotorData({ ...motorData, seatingCapacity: e.target.value })}
                        />
                        <input
                          type="number"
                          className="input"
                          placeholder="Tyres (4)"
                          style={{ width: '70px', fontSize: '13px' }}
                          value={motorData.numberOfTyres || ''}
                          onChange={(e) => setMotorData({ ...motorData, numberOfTyres: e.target.value })}
                        />
                        <input
                          type="text"
                          className="input"
                          placeholder="Color (e.g. White)"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.vehicleColor || ''}
                          onChange={(e) => setMotorData({ ...motorData, vehicleColor: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Registration Date & State
                        </label>
                        {renderFieldBadge('motor.registrationDate')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="date"
                          className="input"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.registrationDate || ''}
                          onChange={(e) => setMotorData({ ...motorData, registrationDate: e.target.value })}
                        />
                        <input
                          type="text"
                          className="input"
                          placeholder="Reg State"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.registrationState || ''}
                          onChange={(e) => setMotorData({ ...motorData, registrationState: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          RTO Code, Name & Zone
                        </label>
                        {renderFieldBadge('motor.rtoCode')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          className="input"
                          placeholder="RTO Code (e.g. MH02)"
                          style={{ width: '80px', fontSize: '13px' }}
                          value={motorData.rtoCode || ''}
                          onChange={(e) => setMotorData({ ...motorData, rtoCode: e.target.value.toUpperCase() })}
                        />
                        <input
                          type="text"
                          className="input"
                          placeholder="RTO Name"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.rtoName || ''}
                          onChange={(e) => setMotorData({ ...motorData, rtoName: e.target.value })}
                        />
                        <input
                          type="text"
                          className="input"
                          placeholder="Zone (A/B)"
                          style={{ width: '70px', fontSize: '13px' }}
                          value={motorData.zone || ''}
                          onChange={(e) => setMotorData({ ...motorData, zone: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Manufacturing Month & Year
                        </label>
                        {renderFieldBadge('motor.manufacturingYear')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          className="input"
                          placeholder="Month (e.g. 05 or May)"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.manufacturingMonth || ''}
                          onChange={(e) => setMotorData({ ...motorData, manufacturingMonth: e.target.value })}
                        />
                        <input
                          type="number"
                          className="input"
                          placeholder="Year (e.g. 2023)"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.manufacturingYear || ''}
                          onChange={(e) => setMotorData({ ...motorData, manufacturingYear: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Chassis Number (VIN)
                        </label>
                        {renderFieldBadge('motor.chassisNumber')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px', textTransform: 'uppercase' }}
                        value={motorData.chassisNumber || ''}
                        onChange={(e) => setMotorData({ ...motorData, chassisNumber: e.target.value.toUpperCase() })}
                        placeholder="17-character VIN/Chassis"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Engine Number
                        </label>
                        {renderFieldBadge('motor.engineNumber')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px', textTransform: 'uppercase' }}
                        value={motorData.engineNumber || ''}
                        onChange={(e) => setMotorData({ ...motorData, engineNumber: e.target.value.toUpperCase() })}
                        placeholder="Engine identification number"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          VIN / Other Identification
                        </label>
                        {renderFieldBadge('motor.vinNumber')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px', textTransform: 'uppercase' }}
                        value={motorData.vinNumber || motorData.identificationNumber || ''}
                        onChange={(e) => setMotorData({ ...motorData, vinNumber: e.target.value.toUpperCase(), identificationNumber: e.target.value.toUpperCase() })}
                      />
                    </div>
                  </div>
                )}

                {/* 3. Policy Details */}
                {(
                  <div id="review-policy" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', scrollMarginTop: '12px' }}>
                    <div style={{ gridColumn: 'span 2', paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--color-text-main)' }}>3. Policy details</h3>
                    </div>
                    <div style={{ gridColumn: 'span 2' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Insurance Company / Insurer *
                        </label>
                        {renderFieldBadge('policy.insurer')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={policyData.insurer || ''}
                        onChange={(e) => setPolicyData({ ...policyData, insurer: e.target.value })}
                        placeholder="e.g. HDFC ERGO General Insurance Co."
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Policy Number *
                        </label>
                        {renderFieldBadge('policy.policyNumber')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px', fontWeight: '700', color: 'var(--color-accent)' }}
                        value={policyData.policyNumber || ''}
                        onChange={(e) => setPolicyData({ ...policyData, policyNumber: e.target.value })}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Plan / Product Name
                        </label>
                        {renderFieldBadge('policy.productName')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={policyData.productName || ''}
                        onChange={(e) => setPolicyData({ ...policyData, productName: e.target.value })}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Policy Type & Class
                        </label>
                        {renderFieldBadge('policy.policyType')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <select
                          className="select"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={policyData.policyType || 'comprehensive'}
                          onChange={(e) => setPolicyData({ ...policyData, policyType: e.target.value })}
                        >
                          <option value="comprehensive">Comprehensive / Package</option>
                          <option value="third_party">Third Party Only</option>
                          <option value="own_damage">Standalone Own Damage</option>
                          <option value="bundled">Bundled</option>
                          <option value="term">Term Life</option>
                          <option value="floater">Family Floater</option>
                          <option value="individual">Individual</option>
                        </select>
                        <select
                          className="select"
                          style={{ width: '120px', fontSize: '13px' }}
                          value={policyData.businessType || 'renewal'}
                          onChange={(e) => setPolicyData({ ...policyData, businessType: e.target.value })}
                        >
                          <option value="renewal">Rollover / Renewal</option>
                          <option value="new">New Business</option>
                          <option value="break_in">Break-in</option>
                          <option value="endorsement">Endorsement</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Policy Issue Date
                        </label>
                        {renderFieldBadge('policy.issueDate')}
                      </div>
                      <input
                        type="date"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={policyData.issueDate || ''}
                        onChange={(e) => setPolicyData({ ...policyData, issueDate: e.target.value })}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Policy Start Date
                        </label>
                        {renderFieldBadge('policy.startDate')}
                      </div>
                      <input
                        type="date"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={policyData.startDate || ''}
                        onChange={(e) => setPolicyData({ ...policyData, startDate: e.target.value })}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Policy End Date
                        </label>
                        {renderFieldBadge('policy.endDate')}
                      </div>
                      <input
                        type="date"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={policyData.endDate || ''}
                        onChange={(e) => setPolicyData({ ...policyData, endDate: e.target.value })}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Next Renewal Due Date *
                        </label>
                        {renderFieldBadge('policy.renewalDate')}
                      </div>
                      <input
                        type="date"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={policyData.renewalDate || ''}
                        onChange={(e) => setPolicyData({ ...policyData, renewalDate: e.target.value })}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Sum Insured / Sum Assured (INR)
                        </label>
                        {renderFieldBadge('policy.sumAssured')}
                      </div>
                      <input
                        type="number"
                        className="input"
                        style={{ width: '100%', fontSize: '13px', fontWeight: '600' }}
                        value={policyData.sumAssured || ''}
                        onChange={(e) => setPolicyData({ ...policyData, sumAssured: e.target.value })}
                        placeholder="500000"
                      />
                    </div>

                    {/* Section E: Previous Policy (For Motor) */}
                    {selectedType === 'motor' && (
                      <div style={{ gridColumn: 'span 2', marginTop: '8px', padding: '10px', backgroundColor: 'var(--color-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
                        <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-main)', marginBottom: '8px' }}>
                          Previous Policy Information (Prior Period)
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                              Previous Insurer
                            </label>
                            <input
                              type="text"
                              className="input"
                              style={{ width: '100%', fontSize: '12px' }}
                              value={policyData.previousInsurer || ''}
                              onChange={(e) => setPolicyData({ ...policyData, previousInsurer: e.target.value })}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                              Previous Policy No.
                            </label>
                            <input
                              type="text"
                              className="input"
                              style={{ width: '100%', fontSize: '12px' }}
                              value={policyData.previousPolicyNumber || ''}
                              onChange={(e) => setPolicyData({ ...policyData, previousPolicyNumber: e.target.value })}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                              Previous Policy Type
                            </label>
                            <input
                              type="text"
                              className="input"
                              style={{ width: '100%', fontSize: '12px' }}
                              value={motorData.previousPolicyType || ''}
                              onChange={(e) => setMotorData({ ...motorData, previousPolicyType: e.target.value })}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                              Previous Start Date
                            </label>
                            <input
                              type="date"
                              className="input"
                              style={{ width: '100%', fontSize: '12px' }}
                              value={motorData.previousPolicyStartDate || ''}
                              onChange={(e) => setMotorData({ ...motorData, previousPolicyStartDate: e.target.value })}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                              Previous Expiry Date
                            </label>
                            <input
                              type="date"
                              className="input"
                              style={{ width: '100%', fontSize: '12px' }}
                              value={motorData.previousPolicyEndDate || ''}
                              onChange={(e) => setMotorData({ ...motorData, previousPolicyEndDate: e.target.value })}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                              Previous NCB (%)
                            </label>
                            <input
                              type="number"
                              className="input"
                              style={{ width: '100%', fontSize: '12px' }}
                              value={motorData.previousNcbPercentage || motorData.previousNcb || ''}
                              onChange={(e) => setMotorData({ ...motorData, previousNcbPercentage: e.target.value, previousNcb: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 4. Coverage & Add-ons */}
                {(
                  <div id="review-coverage" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', scrollMarginTop: '12px' }}>
                    <div style={{ gridColumn: 'span 2', paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--color-text-main)' }}>4. Coverage and add-ons</h3>
                    </div>
                    {selectedType === 'motor' ? (
                      <>
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                            <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                              Insured Declared Value - IDV (INR) *
                            </label>
                            {renderFieldBadge('motor.idv')}
                          </div>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px', fontWeight: '700', color: 'var(--color-accent)' }}
                            value={motorData.idv || ''}
                            onChange={(e) => setMotorData({ ...motorData, idv: e.target.value })}
                            placeholder="e.g. 850000"
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                            <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                              Vehicle Value / Ex-Showroom (INR)
                            </label>
                            {renderFieldBadge('motor.vehicleValue')}
                          </div>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={motorData.vehicleValue || ''}
                            onChange={(e) => setMotorData({ ...motorData, vehicleValue: e.target.value })}
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                            <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                              Current NCB Discount (%)
                            </label>
                            {renderFieldBadge('motor.ncbPercentage')}
                          </div>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px', fontWeight: '600' }}
                            value={motorData.ncbPercentage || motorData.currentNcbPercentage || ''}
                            onChange={(e) => setMotorData({ ...motorData, ncbPercentage: e.target.value, currentNcbPercentage: e.target.value })}
                            placeholder="e.g. 20, 25, 35, 45, 50"
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                            <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                              Previous NCB (%)
                            </label>
                            {renderFieldBadge('motor.previousNcbPercentage')}
                          </div>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={motorData.previousNcbPercentage || motorData.previousNcb || ''}
                            onChange={(e) => setMotorData({ ...motorData, previousNcbPercentage: e.target.value, previousNcb: e.target.value })}
                          />
                        </div>

                        {/* Standalone OD / Active Third Party Details */}
                        <div style={{ gridColumn: 'span 2', padding: '10px', backgroundColor: 'var(--color-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
                          <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-main)', marginBottom: '8px' }}>
                            Active Third Party (TP) Policy Schedule (For Standalone OD)
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px' }}>
                            <div>
                              <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                                TP Insurer
                              </label>
                              <input
                                type="text"
                                className="input"
                                style={{ width: '100%', fontSize: '12px' }}
                                value={motorData.activeTpInsurerName || ''}
                                onChange={(e) => setMotorData({ ...motorData, activeTpInsurerName: e.target.value })}
                              />
                            </div>
                            <div>
                              <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                                TP Policy Number
                              </label>
                              <input
                                type="text"
                                className="input"
                                style={{ width: '100%', fontSize: '12px' }}
                                value={motorData.activeTpPolicyNumber || ''}
                                onChange={(e) => setMotorData({ ...motorData, activeTpPolicyNumber: e.target.value })}
                              />
                            </div>
                            <div>
                              <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                                TP Start Date
                              </label>
                              <input
                                type="date"
                                className="input"
                                style={{ width: '100%', fontSize: '12px' }}
                                value={motorData.activeTpPolicyStartDate || ''}
                                onChange={(e) => setMotorData({ ...motorData, activeTpPolicyStartDate: e.target.value })}
                              />
                            </div>
                            <div>
                              <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                                TP End Date
                              </label>
                              <input
                                type="date"
                                className="input"
                                style={{ width: '100%', fontSize: '12px' }}
                                value={motorData.activeTpPolicyEndDate || ''}
                                onChange={(e) => setMotorData({ ...motorData, activeTpPolicyEndDate: e.target.value })}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Financing & Hypothecation */}
                        <div style={{ gridColumn: 'span 2', padding: '10px', backgroundColor: 'var(--color-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
                          <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-main)', marginBottom: '8px' }}>
                            Financing & Hypothecation Details
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 1fr', gap: '8px' }}>
                            <div>
                              <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                                Financed / Hypothecated
                              </label>
                              <select
                                className="select"
                                style={{ width: '100%', fontSize: '12px' }}
                                value={motorData.financed === true ? 'yes' : motorData.financed === false ? 'no' : ''}
                                onChange={(e) => setMotorData({ ...motorData, financed: e.target.value === 'yes' ? true : e.target.value === 'no' ? false : null })}
                              >
                                <option value="">Not Stated</option>
                                <option value="yes">Yes (Hypothecated)</option>
                                <option value="no">No</option>
                              </select>
                            </div>
                            <div>
                              <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                                Financier / Bank Name
                              </label>
                              <input
                                type="text"
                                className="input"
                                style={{ width: '100%', fontSize: '12px' }}
                                value={motorData.financierName || motorData.loanProvider || ''}
                                onChange={(e) => setMotorData({ ...motorData, financierName: e.target.value, loanProvider: e.target.value })}
                                placeholder="e.g. HDFC Bank Ltd / ICICI Bank"
                              />
                            </div>
                            <div>
                              <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)', display: 'block', marginBottom: '2px' }}>
                                Agreement / Account No
                              </label>
                              <input
                                type="text"
                                className="input"
                                style={{ width: '100%', fontSize: '12px' }}
                                value={motorData.hypothecation || ''}
                                onChange={(e) => setMotorData({ ...motorData, hypothecation: e.target.value })}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Add-on Covers Matrix */}
                        <div style={{ gridColumn: 'span 2' }}>
                          <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-main)', display: 'block', marginBottom: '8px' }}>
                            Add-on Covers & Endorsements
                          </label>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', padding: '10px', backgroundColor: '#f8fafc', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
                            {[
                              { key: 'zeroDepreciation', label: 'Zero Depreciation (Nil Dep / Bumper to Bumper)' },
                              { key: 'engineProtection', label: 'Engine & Gearbox Protection' },
                              { key: 'roadsideAssistance', label: '24x7 Roadside Assistance (RSA)' },
                              { key: 'consumables', label: 'Consumables Expense Cover' },
                              { key: 'returnToInvoice', label: 'Return to Invoice (RTI)' },
                              { key: 'ncbProtector', label: 'NCB Retention / Protector' },
                              { key: 'tyreProtector', label: 'Tyre & Rim Secure' },
                              { key: 'keyReplacement', label: 'Key & Lock Replacement' },
                              { key: 'personalBelongings', label: 'Loss of Personal Belongings' },
                              { key: 'personalAccidentCover', label: 'Owner-Driver Personal Accident (PA Cover)' }
                            ].map(addon => (
                              <label key={addon.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={!!motorData[addon.key]}
                                  onChange={(e) => setMotorData({ ...motorData, [addon.key]: e.target.checked })}
                                />
                                <span style={{ fontWeight: motorData[addon.key] ? '600' : '400', color: motorData[addon.key] ? 'var(--color-accent)' : 'var(--color-text-main)' }}>
                                  {addon.label}
                                </span>
                              </label>
                            ))}
                          </div>

                          {/* Dynamic Add-ons if parsed */}
                          {motorData.addons && motorData.addons.length > 0 && (
                            <div style={{ marginTop: '8px' }}>
                              <div style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-text-muted)', marginBottom: '4px' }}>
                                Detected Add-on Breakdown:
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                {motorData.addons.map((a, idx) => (
                                  <span key={idx} style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1' }}>
                                    {a.name || a.code}: ₹{a.premium || 0}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    ) : selectedType === 'health' ? (
                      <>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Room Rent Limit
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={healthDetails.roomRentLimit || ''}
                            onChange={(e) => setHealthDetails({ ...healthDetails, roomRentLimit: e.target.value })}
                            placeholder="e.g. 1% of SI or No Capping"
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            ICU Limit
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={healthDetails.icuLimit || ''}
                            onChange={(e) => setHealthDetails({ ...healthDetails, icuLimit: e.target.value })}
                            placeholder="e.g. 2% of SI or No Capping"
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Co-Payment (%)
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={healthDetails.coPayment || ''}
                            onChange={(e) => setHealthDetails({ ...healthDetails, coPayment: e.target.value })}
                            placeholder="0% or 10%"
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Deductible / Aggregate Deductible (INR)
                          </label>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={selectedSubtype === 'super_top_up' ? (healthDetails.aggregateDeductible || '') : (healthDetails.deductible || '')}
                            onChange={(e) => {
                              if (selectedSubtype === 'super_top_up') setHealthDetails({ ...healthDetails, aggregateDeductible: e.target.value });
                              else setHealthDetails({ ...healthDetails, deductible: e.target.value });
                            }}
                            placeholder="e.g. 500000"
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Cumulative Bonus (NCB)
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={healthDetails.cumulativeBonus || ''}
                            onChange={(e) => setHealthDetails({ ...healthDetails, cumulativeBonus: e.target.value })}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Restoration Benefit
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={healthDetails.restorationBenefit || ''}
                            onChange={(e) => setHealthDetails({ ...healthDetails, restorationBenefit: e.target.value })}
                          />
                        </div>
                      </>
                    ) : selectedType === 'life' ? (
                      <>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            IRDAI UIN Code
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={lifeDetails.uin || ''}
                            onChange={(e) => setLifeDetails({ ...lifeDetails, uin: e.target.value })}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Policy Term / PPT (Years)
                          </label>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <input
                              type="number"
                              className="input"
                              placeholder="Policy Term"
                              style={{ flex: 1, fontSize: '13px' }}
                              value={lifeDetails.policyTermYears || ''}
                              onChange={(e) => setLifeDetails({ ...lifeDetails, policyTermYears: e.target.value })}
                            />
                            <input
                              type="number"
                              className="input"
                              placeholder="PPT"
                              style={{ flex: 1, fontSize: '13px' }}
                              value={lifeDetails.premiumPaymentTermYears || ''}
                              onChange={(e) => setLifeDetails({ ...lifeDetails, premiumPaymentTermYears: e.target.value })}
                            />
                          </div>
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Death Benefit Payout
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={lifeDetails.deathBenefit || ''}
                            onChange={(e) => setLifeDetails({ ...lifeDetails, deathBenefit: e.target.value })}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Maturity Benefit (INR)
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={lifeDetails.maturityBenefit || ''}
                            onChange={(e) => setLifeDetails({ ...lifeDetails, maturityBenefit: e.target.value })}
                          />
                        </div>
                      </>
                    ) : selectedSubtype === 'travel' ? (
                      <>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Passport Number
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={travelDetails.passportNumber || ''}
                            onChange={(e) => setTravelDetails({ ...travelDetails, passportNumber: e.target.value })}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Destination Country
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={travelDetails.destinationCountry || ''}
                            onChange={(e) => setTravelDetails({ ...travelDetails, destinationCountry: e.target.value })}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Trip Duration (Days)
                          </label>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={travelDetails.tripDurationDays || ''}
                            onChange={(e) => setTravelDetails({ ...travelDetails, tripDurationDays: e.target.value })}
                          />
                        </div>
                      </>
                    ) : selectedSubtype === 'home_property' ? (
                      <>
                        <div style={{ gridColumn: 'span 2' }}>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Property Address
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={propertyDetails.propertyAddress || ''}
                            onChange={(e) => setPropertyDetails({ ...propertyDetails, propertyAddress: e.target.value })}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Building Structure Sum Insured (INR)
                          </label>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={propertyDetails.buildingSumInsured || ''}
                            onChange={(e) => setPropertyDetails({ ...propertyDetails, buildingSumInsured: e.target.value })}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '3px' }}>
                            Home Contents Sum Insured (INR)
                          </label>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={propertyDetails.contentsSumInsured || ''}
                            onChange={(e) => setPropertyDetails({ ...propertyDetails, contentsSumInsured: e.target.value })}
                          />
                        </div>
                      </>
                    ) : null}
                  </div>
                )}

                {/* 5. Premium & Financials */}
                {(
                  <div id="review-premium" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', scrollMarginTop: '12px' }}>
                    <div style={{ gridColumn: 'span 2', paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--color-text-main)' }}>5. Premium and tax</h3>
                    </div>
                    {selectedType === 'motor' && (
                      <>
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                            <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                              Basic Own Damage (OD) Premium
                            </label>
                            {renderFieldBadge('motor.ownDamagePremium')}
                          </div>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={motorData.ownDamagePremium || ''}
                            onChange={(e) => setMotorData({ ...motorData, ownDamagePremium: e.target.value })}
                            placeholder="₹ OD"
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                            <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                              Third Party (TP) Premium
                            </label>
                            {renderFieldBadge('motor.thirdPartyPremium')}
                          </div>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={motorData.thirdPartyPremium || ''}
                            onChange={(e) => setMotorData({ ...motorData, thirdPartyPremium: e.target.value })}
                            placeholder="₹ TP"
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                            <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                              Personal Accident (PA) Premium
                            </label>
                            {renderFieldBadge('motor.personalAccidentPremium')}
                          </div>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={motorData.personalAccidentPremium || ''}
                            onChange={(e) => setMotorData({ ...motorData, personalAccidentPremium: e.target.value })}
                            placeholder="₹ PA"
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                            <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                              Add-on Covers Premium
                            </label>
                            {renderFieldBadge('motor.addonPremium')}
                          </div>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '13px' }}
                            value={motorData.addonPremium || ''}
                            onChange={(e) => setMotorData({ ...motorData, addonPremium: e.target.value })}
                            placeholder="₹ Add-ons"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Basic / Net Premium (excl. GST)
                        </label>
                        {renderFieldBadge('premium.basicPremium')}
                      </div>
                      <input
                        type="number"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={policyData.basicPremium || ''}
                        onChange={(e) => setPolicyData({ ...policyData, basicPremium: e.target.value })}
                        placeholder="₹ Net Premium"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Discounts & Loadings
                        </label>
                        {renderFieldBadge('premium.discount')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="number"
                          className="input"
                          placeholder="Discount (-₹)"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.discount || ''}
                          onChange={(e) => setMotorData({ ...motorData, discount: e.target.value })}
                        />
                        <input
                          type="number"
                          className="input"
                          placeholder="Loading (+₹)"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={motorData.loading || ''}
                          onChange={(e) => setMotorData({ ...motorData, loading: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          GST (18%) & Cess Amount
                        </label>
                        {renderFieldBadge('premium.gst')}
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="number"
                          className="input"
                          placeholder="GST Amount"
                          style={{ flex: 1, fontSize: '13px' }}
                          value={policyData.gst || ''}
                          onChange={(e) => setPolicyData({ ...policyData, gst: e.target.value })}
                        />
                        <input
                          type="number"
                          className="input"
                          placeholder="Cess"
                          style={{ width: '80px', fontSize: '13px' }}
                          value={motorData.cess || ''}
                          onChange={(e) => setMotorData({ ...motorData, cess: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '700', color: '#15803d' }}>
                          Gross Paid Premium (INR) *
                        </label>
                        {renderFieldBadge('premium.finalPremium')}
                      </div>
                      <input
                        type="number"
                        className="input"
                        style={{ width: '100%', fontSize: '14px', fontWeight: '700', color: '#15803d', borderColor: '#86efac' }}
                        value={policyData.finalPremium || ''}
                        onChange={(e) => setPolicyData({ ...policyData, finalPremium: e.target.value })}
                        placeholder="₹ Total Gross Premium"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Payment Frequency
                        </label>
                        {renderFieldBadge('premium.frequency', 'CRM Default')}
                      </div>
                      <select
                        className="select"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={policyData.premiumFrequency || 'yearly'}
                        onChange={(e) => setPolicyData({ ...policyData, premiumFrequency: e.target.value })}
                      >
                        <option value="yearly">Yearly / Annual</option>
                        <option value="half_yearly">Half-Yearly</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="monthly">Monthly</option>
                        <option value="single">Single Premium</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* 6. Insured Members (For Health / Floater) */}
                {currentSubtypeSchema.entities.hasMembers && (
                  <div id="review-members" style={{ display: 'flex', flexDirection: 'column', gap: '10px', scrollMarginTop: '12px' }}>
                    <div style={{ paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--color-text-main)' }}>6. Insured lives</h3>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px', fontWeight: '600' }}>Insured Lives Schedule ({insuredMembers.length})</span>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => setInsuredMembers([...insuredMembers, { name: '', relationship: 'Dependent', gender: 'male', memberId: `MEM-${insuredMembers.length + 1}` }])}
                      >
                        + Add Member
                      </button>
                    </div>

                    {insuredMembers.map((m, idx) => (
                      <div key={idx} style={{ padding: '10px', backgroundColor: 'var(--color-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr auto', gap: '8px', alignItems: 'center' }}>
                        <input
                          type="text"
                          className="input"
                          placeholder="Member Name"
                          style={{ fontSize: '12.5px' }}
                          value={m.name || ''}
                          onChange={(e) => {
                            const copy = [...insuredMembers];
                            copy[idx].name = e.target.value;
                            setInsuredMembers(copy);
                          }}
                        />
                        <select
                          className="select"
                          style={{ fontSize: '12px' }}
                          value={m.relationship || 'Self'}
                          onChange={(e) => {
                            const copy = [...insuredMembers];
                            copy[idx].relationship = e.target.value;
                            setInsuredMembers(copy);
                          }}
                        >
                          <option value="Self">Self</option>
                          <option value="Spouse">Spouse / Wife / Husband</option>
                          <option value="Son">Son</option>
                          <option value="Daughter">Daughter</option>
                          <option value="Father">Father</option>
                          <option value="Mother">Mother</option>
                        </select>
                        <input
                          type="number"
                          className="input"
                          placeholder="Age"
                          style={{ fontSize: '12px' }}
                          value={m.age || ''}
                          onChange={(e) => {
                            const copy = [...insuredMembers];
                            copy[idx].age = e.target.value;
                            setInsuredMembers(copy);
                          }}
                        />
                        <select
                          className="select"
                          style={{ fontSize: '12px' }}
                          value={m.gender || 'male'}
                          onChange={(e) => {
                            const copy = [...insuredMembers];
                            copy[idx].gender = e.target.value;
                            setInsuredMembers(copy);
                          }}
                        >
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                        <button
                          style={{ color: '#dc2626', padding: '4px' }}
                          onClick={() => setInsuredMembers(insuredMembers.filter((_, i) => i !== idx))}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* 6. Nominee Details */}
                {(
                  <div id="review-nominee" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', scrollMarginTop: '12px' }}>
                    <div style={{ gridColumn: 'span 2', paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--color-text-main)' }}>7. Nominee details</h3>
                    </div>
                    <div style={{ gridColumn: 'span 2' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Nominee Full Name
                        </label>
                        {renderFieldBadge('nominee.name')}
                      </div>
                      <input
                        type="text"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={nomineeData.name || ''}
                        onChange={(e) => setNomineeData({ ...nomineeData, name: e.target.value })}
                        placeholder="e.g. Suman Sharma"
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Relationship with Insured
                        </label>
                        {renderFieldBadge('nominee.relationship')}
                      </div>
                      <select
                        className="select"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={nomineeData.relation || 'Spouse'}
                        onChange={(e) => setNomineeData({ ...nomineeData, relation: e.target.value })}
                      >
                        <option value="Spouse">Spouse / Husband / Wife</option>
                        <option value="Son">Son</option>
                        <option value="Daughter">Daughter</option>
                        <option value="Father">Father</option>
                        <option value="Mother">Mother</option>
                        <option value="Brother">Brother</option>
                        <option value="Sister">Sister</option>
                        <option value="Partner">Partner</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Nominee Date of Birth
                        </label>
                        {renderFieldBadge('nominee.dob')}
                      </div>
                      <input
                        type="date"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={nomineeData.dob || ''}
                        onChange={(e) => setNomineeData({ ...nomineeData, dob: e.target.value })}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)' }}>
                          Entitlement Share (%)
                        </label>
                        {renderFieldBadge('nominee.share')}
                      </div>
                      <input
                        type="number"
                        className="input"
                        style={{ width: '100%', fontSize: '13px' }}
                        value={nomineeData.share || 100}
                        onChange={(e) => setNomineeData({ ...nomineeData, share: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                {/* 7. Commission Management Tab */}
                {(
                  <div id="review-commission" style={{ display: 'flex', flexDirection: 'column', gap: '14px', scrollMarginTop: '12px' }}>
                    <div style={{ paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--color-text-main)' }}>8. Commission</h3>
                    </div>
                    <div style={{ padding: '12px', backgroundColor: '#f0fdf4', borderRadius: 'var(--radius-sm)', border: '1px solid #bbf7d0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#166534', fontWeight: '700', fontSize: '13px', marginBottom: '4px' }}>
                        <DollarSign size={16} /> Policy Commission Management (Internal CRM)
                      </div>
                      <p style={{ fontSize: '11.5px', color: '#15803d', margin: 0, lineHeight: 1.4 }}>
                        Record agent earnings and brokerage commission. This is a strictly manual CRM feature and is never extracted from client documents.
                      </p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      {/* Commission Type */}
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '6px' }}>
                          Commission Type *
                        </label>
                        <div style={{ display: 'flex', gap: '12px' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer', fontWeight: commissionData.commissionType === 'percentage' ? '600' : '400' }}>
                            <input
                              type="radio"
                              name="commissionType"
                              value="percentage"
                              checked={commissionData.commissionType === 'percentage'}
                              onChange={() => setCommissionData(prev => ({ ...prev, commissionType: 'percentage' }))}
                            />
                            Percentage (%)
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer', fontWeight: commissionData.commissionType === 'flat' ? '600' : '400' }}>
                            <input
                              type="radio"
                              name="commissionType"
                              value="flat"
                              checked={commissionData.commissionType === 'flat'}
                              onChange={() => setCommissionData(prev => ({ ...prev, commissionType: 'flat' }))}
                            />
                            Flat Amount (₹)
                          </label>
                        </div>
                      </div>

                      {/* Commission Status */}
                      <div>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '4px' }}>
                          Commission Status
                        </label>
                        <select
                          className="input"
                          style={{ width: '100%', fontSize: '12px' }}
                          value={commissionData.commissionStatus}
                          onChange={(e) => setCommissionData(prev => ({ ...prev, commissionStatus: e.target.value }))}
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="paid">Paid</option>
                        </select>
                      </div>

                      {/* If Percentage: Commission Basis & Percentage */}
                      {commissionData.commissionType === 'percentage' && (
                        <>
                          <div>
                            <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '4px' }}>
                              Calculation Basis Premium
                            </label>
                            <select
                              className="input"
                              style={{ width: '100%', fontSize: '12px' }}
                              value={commissionData.commissionBasis}
                              onChange={(e) => setCommissionData(prev => ({ ...prev, commissionBasis: e.target.value }))}
                            >
                              <option value="net_premium">Net Premium</option>
                              <option value="final_premium">Final / Gross Premium</option>
                              <option value="basic_premium">Basic Premium</option>
                              {selectedType === 'motor' && <option value="od_premium">OD Premium (Own Damage)</option>}
                              <option value="other_premium">Other Premium</option>
                            </select>
                            <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '3px' }}>
                              Base Amount: <strong>₹{getCommissionBasisAmount().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                            </div>
                          </div>

                          <div>
                            <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '4px' }}>
                              Commission Rate (%) *
                            </label>
                            <div style={{ position: 'relative' }}>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                className="input"
                                style={{ width: '100%', fontSize: '12px', paddingRight: '28px' }}
                                value={commissionData.commissionPercentage}
                                onChange={(e) => setCommissionData(prev => ({ ...prev, commissionPercentage: e.target.value }))}
                                placeholder="e.g. 15"
                              />
                              <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: '12px', pointerEvents: 'none' }}>%</span>
                            </div>
                            <div style={{ fontSize: '11px', color: '#059669', marginTop: '3px', fontWeight: '600' }}>
                              Live Commission: ₹{getComputedCommissionAmount().toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </div>
                          </div>
                        </>
                      )}

                      {/* If Flat: Flat Amount */}
                      {commissionData.commissionType === 'flat' && (
                        <div style={{ gridColumn: 'span 2' }}>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '4px' }}>
                            Flat Commission Amount (₹) *
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="input"
                            style={{ width: '100%', fontSize: '12px' }}
                            value={commissionData.flatAmount}
                            onChange={(e) => setCommissionData(prev => ({ ...prev, flatAmount: e.target.value }))}
                            placeholder="e.g. 2500"
                          />
                        </div>
                      )}

                      {/* Remarks */}
                      <div style={{ gridColumn: 'span 2' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-text-main)', display: 'block', marginBottom: '4px' }}>
                          Commission Notes / Remarks
                        </label>
                        <textarea
                          className="input"
                          rows={2}
                          style={{ width: '100%', fontSize: '12px', resize: 'vertical' }}
                          value={commissionData.remarks}
                          onChange={(e) => setCommissionData(prev => ({ ...prev, remarks: e.target.value }))}
                          placeholder="Optional internal notes on commission agreement or payout conditions..."
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 8. Additional / CRM Metadata (Broker & Payment Details) */}
                {(
                  <div id="review-crm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', scrollMarginTop: '12px' }}>
                    <div style={{ gridColumn: 'span 2', paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--color-text-main)' }}>9. Additional CRM and payment details</h3>
                    </div>
                    <div style={{ gridColumn: 'span 2', padding: '10px', backgroundColor: 'var(--color-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
                      <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-main)', marginBottom: '8px' }}>
                        Intermediary / Brokerage Information
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)' }}>
                              Broker / Agency Name
                            </label>
                            {renderFieldBadge('brokerDetails.brokerAgency')}
                          </div>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '12px' }}
                            value={brokerData.brokerAgency || ''}
                            onChange={(e) => setBrokerData({ ...brokerData, brokerAgency: e.target.value })}
                            placeholder="e.g. INSecure Insurance Broking"
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)' }}>
                              Agent / POSP Name
                            </label>
                            {renderFieldBadge('brokerDetails.agentName')}
                          </div>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '12px' }}
                            value={brokerData.agentName || ''}
                            onChange={(e) => setBrokerData({ ...brokerData, agentName: e.target.value })}
                            placeholder="Agent Name"
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)' }}>
                              Sub-Agent / Reference
                            </label>
                            {renderFieldBadge('brokerDetails.subAgent')}
                          </div>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '12px' }}
                            value={brokerData.subAgent || ''}
                            onChange={(e) => setBrokerData({ ...brokerData, subAgent: e.target.value })}
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)' }}>
                              Broker Code / Agent Code
                            </label>
                            {renderFieldBadge('brokerDetails.agentCode')}
                          </div>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <input
                              type="text"
                              className="input"
                              placeholder="Broker Code"
                              style={{ flex: 1, fontSize: '12px' }}
                              value={brokerData.brokerCode || ''}
                              onChange={(e) => setBrokerData({ ...brokerData, brokerCode: e.target.value })}
                            />
                            <input
                              type="text"
                              className="input"
                              placeholder="Agent Code"
                              style={{ flex: 1, fontSize: '12px' }}
                              value={brokerData.agentCode || ''}
                              onChange={(e) => setBrokerData({ ...brokerData, agentCode: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{ gridColumn: 'span 2', padding: '10px', backgroundColor: 'var(--color-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
                      <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-text-main)', marginBottom: '8px' }}>
                        Payment & Receipt Details
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)' }}>
                              Payment Status
                            </label>
                            {renderFieldBadge('paymentDetails.paymentStatus')}
                          </div>
                          <select
                            className="select"
                            style={{ width: '100%', fontSize: '12px' }}
                            value={paymentData.paymentStatus || 'completed'}
                            onChange={(e) => setPaymentData({ ...paymentData, paymentStatus: e.target.value })}
                          >
                            <option value="completed">Completed / Paid</option>
                            <option value="pending">Pending</option>
                            <option value="failed">Failed</option>
                            <option value="refunded">Refunded</option>
                          </select>
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)' }}>
                              Payment Mode / Method
                            </label>
                            {renderFieldBadge('paymentDetails.paymentMethod')}
                          </div>
                          <select
                            className="select"
                            style={{ width: '100%', fontSize: '12px' }}
                            value={paymentData.paymentMethod || 'Online'}
                            onChange={(e) => setPaymentData({ ...paymentData, paymentMethod: e.target.value })}
                          >
                            <option value="Online">Online (UPI / NetBanking)</option>
                            <option value="Credit Card">Credit Card</option>
                            <option value="Debit Card">Debit Card</option>
                            <option value="Cheque">Cheque</option>
                            <option value="NEFT/RTGS">NEFT / RTGS</option>
                            <option value="Cash">Cash</option>
                          </select>
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)' }}>
                              Payment Date
                            </label>
                            {renderFieldBadge('paymentDetails.paymentDate')}
                          </div>
                          <input
                            type="date"
                            className="input"
                            style={{ width: '100%', fontSize: '12px' }}
                            value={paymentData.paymentDate || ''}
                            onChange={(e) => setPaymentData({ ...paymentData, paymentDate: e.target.value })}
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)' }}>
                              Payment Amount (INR)
                            </label>
                            {renderFieldBadge('paymentDetails.paymentAmount')}
                          </div>
                          <input
                            type="number"
                            className="input"
                            style={{ width: '100%', fontSize: '12px' }}
                            value={paymentData.paymentAmount || ''}
                            onChange={(e) => setPaymentData({ ...paymentData, paymentAmount: e.target.value })}
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)' }}>
                              Transaction Reference / UTR
                            </label>
                            {renderFieldBadge('paymentDetails.transactionReference')}
                          </div>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '12px' }}
                            value={paymentData.transactionReference || ''}
                            onChange={(e) => setPaymentData({ ...paymentData, transactionReference: e.target.value })}
                            placeholder="UTR / Transaction ID"
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                            <label style={{ fontSize: '11px', fontWeight: '500', color: 'var(--color-text-muted)' }}>
                              Receipt Number
                            </label>
                            {renderFieldBadge('paymentDetails.receiptNumber')}
                          </div>
                          <input
                            type="text"
                            className="input"
                            style={{ width: '100%', fontSize: '12px' }}
                            value={paymentData.receiptNumber || ''}
                            onChange={(e) => setPaymentData({ ...paymentData, receiptNumber: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 9. KYC & Supporting Policy Documents (Optional) */}
                {(
                  <div id="review-documents" style={{ display: 'flex', flexDirection: 'column', gap: '14px', scrollMarginTop: '12px' }}>
                    <div style={{ paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--color-text-main)' }}>10. Supporting documents</h3>
                    </div>
                    <div style={{
                      padding: '12px 14px',
                      backgroundColor: '#f8fafc',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--color-text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <FileCheck size={16} style={{ color: 'var(--color-primary)' }} />
                          <span>Supporting Policy & KYC Documents</span>
                          <span style={{ fontSize: '10px', fontWeight: '700', backgroundColor: '#e2e8f0', color: '#475569', padding: '2px 8px', borderRadius: '12px' }}>
                            OPTIONAL
                          </span>
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', marginTop: '3px' }}>
                          These uploads are optional. You can confirm & create the policy without uploading any documents.
                        </div>
                      </div>
                      {Object.values(policyDocsToUpload).some(Boolean) && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setPolicyDocsToUpload({ AADHAAR: null, PAN: null, RC: null, GST_CERTIFICATE: null })}
                          style={{ fontSize: '11px', color: '#dc2626' }}
                        >
                          Clear All
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      {[
                        { type: 'AADHAAR', title: 'Aadhaar Card', subtitle: 'Customer identity / address proof' },
                        { type: 'PAN', title: 'PAN Card', subtitle: 'Tax identification / KYC card' },
                        { type: 'RC', title: 'RC (Registration Certificate)', subtitle: 'Vehicle registration certificate' },
                        { type: 'GST_CERTIFICATE', title: 'GST Certificate', subtitle: 'Commercial / corporate GST certificate' }
                      ].map(doc => {
                        const currentFile = policyDocsToUpload[doc.type];
                        return (
                          <div
                            key={doc.type}
                            style={{
                              padding: '12px',
                              borderRadius: 'var(--radius-sm)',
                              border: currentFile ? '1.5px solid #22c55e' : '1px solid var(--color-border)',
                              backgroundColor: currentFile ? '#f0fdf4' : 'var(--color-bg)',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: '10px'
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                                <span style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--color-text-main)' }}>
                                  {doc.title}
                                </span>
                                <span style={{ fontSize: '10.5px', fontWeight: '600', color: currentFile ? '#16a34a' : 'var(--color-text-muted)' }}>
                                  {currentFile ? 'Attached' : 'Optional'}
                                </span>
                              </div>
                              <p style={{ fontSize: '11px', color: 'var(--color-text-muted)', margin: 0 }}>
                                {doc.subtitle}
                              </p>
                            </div>

                            {currentFile ? (
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '7px 10px',
                                backgroundColor: '#ffffff',
                                borderRadius: '6px',
                                border: '1px solid #bbf7d0'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                                  <CheckCircle2 size={15} style={{ color: '#16a34a', flexShrink: 0 }} />
                                  <div style={{ overflow: 'hidden' }}>
                                    <div style={{ fontSize: '11.5px', fontWeight: '600', color: '#15803d', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                      {currentFile.name}
                                    </div>
                                    <div style={{ fontSize: '10px', color: '#64748b' }}>
                                      {(currentFile.size / 1024).toFixed(1)} KB • Will upload on save
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDoc(doc.type)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#ef4444',
                                    cursor: 'pointer',
                                    padding: '3px',
                                    display: 'flex',
                                    alignItems: 'center'
                                  }}
                                  title="Remove attached file"
                                >
                                  <XCircle size={15} />
                                </button>
                              </div>
                            ) : (
                              <div>
                                <label
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '6px',
                                    padding: '8px 10px',
                                    border: '1.5px dashed var(--color-border)',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    fontSize: '11.5px',
                                    fontWeight: '600',
                                    color: 'var(--color-primary)',
                                    backgroundColor: '#ffffff'
                                  }}
                                >
                                  <UploadCloud size={14} />
                                  <span>Choose File (PDF, JPG, PNG)</span>
                                  <input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                                    style={{ display: 'none' }}
                                    onChange={(e) => handleSelectDoc(doc.type, e.target.files[0])}
                                  />
                                </label>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div style={{
                      padding: '10px 12px',
                      backgroundColor: '#f1f5f9',
                      borderRadius: '6px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                        💡 You can confirm the policy right now without uploading any documents.
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '11px' }}
                        onClick={() => scrollToReviewSection('policy')}
                      >
                        Return to Policy Form
                      </button>
                    </div>
                  </div>
                )}

              </div>

              {/* Review Action Footer */}
              <div style={{ flexShrink: 0, padding: '12px 16px', borderTop: '1px solid var(--color-border)', backgroundColor: 'var(--color-bg)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {Object.values(policyDocsToUpload).some(Boolean) ? (
                    <span style={{ color: '#15803d', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <CheckCircle2 size={14} />
                      {Object.values(policyDocsToUpload).filter(Boolean).length} KYC document(s) attached
                    </span>
                  ) : (
                    <span style={{ color: '#64748b' }}>
                      No KYC documents attached (Optional — skip enabled)
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button className="btn btn-secondary btn-sm" onClick={handleClose}>
                    Cancel
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
                    disabled={isConfirming}
                    onClick={handleConfirmAndSave}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--color-accent)' }}
                  >
                    <CheckCircle2 size={15} />
                    <span>{isConfirming ? 'Uploading Policy...' : 'Save & Upload Policy'}</span>
                  </button>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}
    </Modal>
  );
};
