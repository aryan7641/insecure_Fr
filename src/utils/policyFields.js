const isExtractedField = (field) => (
  field &&
  typeof field === 'object' &&
  !Array.isArray(field) &&
  Object.hasOwn(field, 'value') &&
  (Object.hasOwn(field, 'status') || Object.hasOwn(field, 'confidence'))
);

export const unwrapPolicyFields = (value) => {
  if (isExtractedField(value)) {
    return unwrapPolicyFields(value.value);
  }

  if (Array.isArray(value)) {
    return value.map(unwrapPolicyFields);
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [key, unwrapPolicyFields(nestedValue)])
    );
  }

  return value;
};

export const normalizePolicyApiResponse = (url, payload) => (
  url.includes('/insurance-policies') ? unwrapPolicyFields(payload) : payload
);
