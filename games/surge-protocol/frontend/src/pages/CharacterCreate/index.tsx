/**
 * Character Creation Page
 * Multi-step character creation wizard
 */

import { useEffect, useState } from 'preact/hooks';
import { useLocation, Redirect } from 'wouter-preact';
import { Button, Card } from '@components/ui';
import { authService } from '@/api/authService';
import { characterService, type CreationOptions } from '@/api/characterService';
import { ApiError } from '@/api/client';
import { isAuthenticated } from '@/stores/authStore';
import styles from './CharacterCreate.module.css';

type Step = 'identity' | 'attributes' | 'confirm';

interface Identity {
  legalName: string;
  streetName: string;
  handle: string;
  sex: string;
  age: string;
}

type IdentityErrors = Partial<Record<keyof Identity, string>>;

const SEX_OPTIONS = [
  { value: 'UNKNOWN', label: 'Prefer not to say' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'MALE', label: 'Male' },
  { value: 'NONBINARY', label: 'Nonbinary' },
  { value: 'INTERSEX', label: 'Intersex' },
];

/** Same limits as the API, so problems show up beside the field. */
function validateIdentity(form: Identity): IdentityErrors {
  const errors: IdentityErrors = {};
  const streetName = form.streetName.trim();
  const handle = form.handle.trim();
  const age = Number(form.age);

  if (form.legalName.trim().length < 2) errors.legalName = 'Enter at least 2 characters';
  if (streetName.length === 1) errors.streetName = 'Enter at least 2 characters, or leave it empty';
  if (handle && !/^[a-zA-Z0-9_-]{3,20}$/.test(handle)) {
    errors.handle = 'Use 3 to 20 letters, numbers, dashes or underscores';
  }
  if (!Number.isInteger(age) || age < 16 || age > 120) {
    errors.age = 'Enter a whole number from 16 to 120';
  }
  return errors;
}

export function CharacterCreate() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<Step>('identity');
  const [options, setOptions] = useState<CreationOptions | null>(null);
  const [form, setForm] = useState<Identity>({
    legalName: '',
    streetName: '',
    handle: '',
    sex: 'UNKNOWN',
    age: '25',
  });
  const [fieldErrors, setFieldErrors] = useState<IdentityErrors>({});
  const [attributes, setAttributes] = useState<Record<string, number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOptions = async () => {
    setError(null);
    try {
      const loaded = await characterService.getCreationOptions();
      setOptions(loaded);
      setAttributes(Object.fromEntries(loaded.attributes.map((a) => [a.code, a.base])));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the character options');
    }
  };

  useEffect(() => {
    if (isAuthenticated.value) loadOptions();
  }, []);

  // Redirect if not authenticated
  if (!isAuthenticated.value) {
    return <Redirect to="/login" />;
  }

  const spent = Object.values(attributes).reduce((sum, value) => sum + value, 0);
  const remainingPoints = (options?.totalPoints ?? 0) - spent;

  const handleInputChange = (field: keyof Identity, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError(null);
  };

  const handleNextStep = () => {
    if (step === 'identity') {
      const errors = validateIdentity(form);
      setFieldErrors(errors);
      if (Object.keys(errors).length > 0) return;
      setStep('attributes');
    } else {
      setStep('confirm');
    }
    setError(null);
  };

  const handlePrevStep = () => {
    setStep(step === 'confirm' ? 'attributes' : 'identity');
    setError(null);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);

    let characterId: string;
    try {
      const { character } = await characterService.create({
        legalName: form.legalName.trim(),
        streetName: form.streetName.trim() || undefined,
        handle: form.handle.trim() || undefined,
        sex: form.sex,
        age: Number(form.age),
        attributes,
      });
      characterId = character.id;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'HANDLE_TAKEN') {
        setFieldErrors({ handle: 'That handle is taken. Try another.' });
        setStep('identity');
      } else {
        setError(err instanceof Error ? err.message : 'Failed to create character');
      }
      setIsSubmitting(false);
      return;
    }

    // Go straight into the game. If only this part fails, the character exists
    // and can be picked from the list.
    try {
      await authService.selectCharacter(characterId);
      await authService.fetchCharacters();
      setLocation('/');
    } catch {
      setLocation('/select-character');
    }
  };

  const handleCancel = () => {
    setLocation('/select-character');
  };

  return (
    <div class={styles.page}>
      <div class={styles.container}>
        {/* Header */}
        <header class={styles.header}>
          <div class={styles.logo}>◈</div>
          <h1 class={styles.title}>Create Character</h1>
          <p class={styles.subtitle}>Forge your identity in the network</p>
        </header>

        {/* Progress */}
        <div class={styles.progress}>
          <ProgressStep
            number={1}
            label="Identity"
            active={step === 'identity'}
            completed={step === 'attributes' || step === 'confirm'}
          />
          <div class={styles.progressLine} />
          <ProgressStep
            number={2}
            label="Attributes"
            active={step === 'attributes'}
            completed={step === 'confirm'}
          />
          <div class={styles.progressLine} />
          <ProgressStep number={3} label="Confirm" active={step === 'confirm'} completed={false} />
        </div>

        {/* Error */}
        {error && (
          <div class={styles.error} role="alert">
            <span>⚠</span>
            <span>{error}</span>
            {!options && (
              <Button variant="secondary" size="sm" onClick={loadOptions}>
                Try again
              </Button>
            )}
          </div>
        )}

        {/* Step Content */}
        <div class={styles.content}>
          {step === 'identity' && (
            <IdentityStep form={form} errors={fieldErrors} onChange={handleInputChange} />
          )}
          {step === 'attributes' && options && (
            <AttributesStep
              options={options}
              attributes={attributes}
              remainingPoints={remainingPoints}
              onChange={setAttributes}
            />
          )}
          {step === 'confirm' && options && (
            <ConfirmStep form={form} attributes={attributes} options={options} />
          )}
        </div>

        {/* Actions */}
        <div class={styles.actions}>
          <Button variant="ghost" onClick={handleCancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <div class={styles.actionsSpacer} />
          {step !== 'identity' && (
            <Button variant="secondary" onClick={handlePrevStep} disabled={isSubmitting}>
              Back
            </Button>
          )}
          {step !== 'confirm' ? (
            <Button
              variant="primary"
              onClick={handleNextStep}
              disabled={!options || (step === 'attributes' && remainingPoints !== 0)}
            >
              Next
            </Button>
          ) : (
            <Button variant="primary" onClick={handleSubmit} disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Character'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Step Components
// =============================================================================

interface IdentityStepProps {
  form: Identity;
  errors: IdentityErrors;
  onChange: (field: keyof Identity, value: string) => void;
}

function IdentityStep({ form, errors, onChange }: IdentityStepProps) {
  /** Props shared by the text fields, including the link to their hint or error. */
  const field = (name: keyof Identity) => ({
    id: `character-${name}`,
    class: `${styles.input} ${errors[name] ? styles.invalid : ''}`,
    value: form[name],
    onInput: (e: Event) => onChange(name, (e.target as HTMLInputElement).value),
    'aria-invalid': !!errors[name],
    'aria-describedby': `character-${name}-hint`,
  });
  const hint = (name: keyof Identity, text: string) => (
    <span
      id={`character-${name}-hint`}
      class={errors[name] ? styles.fieldError : styles.hint}
      role={errors[name] ? 'alert' : undefined}
    >
      {errors[name] ?? text}
    </span>
  );

  return (
    <div class={styles.stepContent}>
      <h2 class={styles.stepTitle}>Identity</h2>
      <p class={styles.stepDescription}>
        Who are you in the eyes of the megacorps and the street?
      </p>

      <div class={styles.formGrid}>
        <div class={styles.formGroup}>
          <label class={styles.label} for="character-legalName">Legal Name</label>
          <input
            type="text"
            {...field('legalName')}
            placeholder="Your registered identity"
            maxLength={100}
          />
          {hint('legalName', 'Your official identity in the system')}
        </div>

        <div class={styles.formGroup}>
          <label class={styles.label} for="character-streetName">Street Name (optional)</label>
          <input
            type="text"
            {...field('streetName')}
            placeholder="What they call you on the street"
            maxLength={50}
          />
          {hint('streetName', 'Alias known in the underground')}
        </div>

        <div class={styles.formGroup}>
          <label class={styles.label} for="character-handle">Handle (optional)</label>
          <div class={styles.inputWithPrefix}>
            <span class={styles.inputPrefix}>@</span>
            <input type="text" {...field('handle')} placeholder="your_handle" maxLength={20} />
          </div>
          {hint('handle', 'Your network identity. Letters, numbers, dashes and underscores.')}
        </div>

        <div class={styles.formRow}>
          <div class={styles.formGroup}>
            <label class={styles.label} for="character-sex">Sex</label>
            <select
              id="character-sex"
              class={styles.select}
              value={form.sex}
              onChange={(e) => onChange('sex', (e.target as HTMLSelectElement).value)}
            >
              {SEX_OPTIONS.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          <div class={styles.formGroup}>
            <label class={styles.label} for="character-age">Age</label>
            <input type="number" {...field('age')} min={16} max={120} />
            {hint('age', '16 or older')}
          </div>
        </div>
      </div>
    </div>
  );
}

interface AttributesStepProps {
  options: CreationOptions;
  attributes: Record<string, number>;
  remainingPoints: number;
  onChange: (attributes: Record<string, number>) => void;
}

function AttributesStep({ options, attributes, remainingPoints, onChange }: AttributesStepProps) {
  const matches = (build: Record<string, number>) =>
    options.attributes.every(({ code }) => build[code] === attributes[code]);

  return (
    <div class={styles.stepContent}>
      <h2 class={styles.stepTitle}>Attributes</h2>
      <p class={styles.stepDescription}>
        Start from a build, or set your own. Lower one attribute to raise another.
      </p>

      <div class={styles.builds} role="group" aria-label="Builds">
        {options.builds.map((build) => (
          <button
            key={build.code}
            type="button"
            class={`${styles.build} ${matches(build.attributes) ? styles.buildSelected : ''}`}
            aria-pressed={matches(build.attributes)}
            onClick={() => onChange(build.attributes)}
          >
            <span class={styles.buildName}>{build.name}</span>
            <span class={styles.buildText}>{build.description}</span>
          </button>
        ))}
      </div>

      <div class={styles.pointsRemaining} aria-live="polite">
        <span class={styles.pointsLabel}>Points Remaining:</span>
        <span class={`${styles.pointsValue} ${remainingPoints === 0 ? styles.complete : ''}`}>
          {remainingPoints}
        </span>
      </div>

      <div class={styles.attributeGrid}>
        {options.attributes.map(({ code, name, description, min, max }) => (
          <div key={code} class={styles.attributeCard}>
            <div class={styles.attrHeader}>
              <span class={styles.attrCode}>{code}</span>
              <span class={styles.attrName}>{name}</span>
            </div>
            <p class={styles.attrDesc}>{description}</p>
            <div class={styles.attrControls}>
              <button
                type="button"
                class={styles.attrButton}
                aria-label={`Lower ${name}`}
                onClick={() => onChange({ ...attributes, [code]: attributes[code] - 1 })}
                disabled={attributes[code] <= min}
              >
                −
              </button>
              <span class={styles.attrValue}>{attributes[code]}</span>
              <button
                type="button"
                class={styles.attrButton}
                aria-label={`Raise ${name}`}
                onClick={() => onChange({ ...attributes, [code]: attributes[code] + 1 })}
                disabled={attributes[code] >= max || remainingPoints <= 0}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface ConfirmStepProps {
  form: Identity;
  attributes: Record<string, number>;
  options: CreationOptions;
}

function ConfirmStep({ form, attributes, options }: ConfirmStepProps) {
  const sex = SEX_OPTIONS.find((o) => o.value === form.sex && o.value !== 'UNKNOWN')?.label;

  return (
    <div class={styles.stepContent}>
      <h2 class={styles.stepTitle}>Confirm</h2>
      <p class={styles.stepDescription}>Review your character before entering the network.</p>

      <Card variant="outlined" padding="lg">
        <div class={styles.confirmGrid}>
          <div class={styles.confirmSection}>
            <h3 class={styles.confirmLabel}>Identity</h3>
            <div class={styles.confirmValue}>
              <span class={styles.primaryName}>{form.streetName || form.legalName}</span>
              {form.streetName && <span class={styles.secondaryName}>({form.legalName})</span>}
            </div>
            {form.handle && <span class={styles.handle}>@{form.handle}</span>}
            <span class={styles.demographics}>
              {sex && `${sex}, `}{form.age} years old
            </span>
          </div>

          <div class={styles.confirmSection}>
            <h3 class={styles.confirmLabel}>Attributes</h3>
            <div class={styles.attrSummary}>
              {options.attributes.map(({ code }) => (
                <div key={code} class={styles.attrSummaryItem}>
                  <span class={styles.attrSummaryCode}>{code}</span>
                  <span class={styles.attrSummaryValue}>{attributes[code]}</span>
                </div>
              ))}
            </div>
          </div>

          <div class={styles.confirmSection}>
            <h3 class={styles.confirmLabel}>Issued to you</h3>
            <span class={styles.demographics}>
              A company courier bike and ¥{options.startingCredits}
            </span>
          </div>
        </div>
      </Card>

      <div class={styles.disclaimer}>
        <span class={styles.disclaimerIcon}>⚡</span>
        <p>You cannot redistribute these points after creating the character.</p>
      </div>
    </div>
  );
}

// =============================================================================
// Sub-components
// =============================================================================

interface ProgressStepProps {
  number: number;
  label: string;
  active: boolean;
  completed: boolean;
}

function ProgressStep({ number, label, active, completed }: ProgressStepProps) {
  return (
    <div class={`${styles.progressStep} ${active ? styles.active : ''} ${completed ? styles.completed : ''}`}>
      <div class={styles.progressNumber}>
        {completed ? '✓' : number}
      </div>
      <span class={styles.progressLabel}>{label}</span>
    </div>
  );
}

export default CharacterCreate;
