// PUBLIC_ prefix required: Astro only exposes env vars starting with PUBLIC_
// to client bundles. Left unset in production for now — EmailJS is not wired
// yet. The e2e suite builds dist with FAKE values (tests/e2e/build-test.mjs)
// so it can intercept and mock the API call; never put real keys/IDs here.
const serviceId = import.meta.env.PUBLIC_MAIL_SERVICE_ID ?? '';
const mailTemplateId = import.meta.env.PUBLIC_MAIL_TEMPLATE_ID ?? '';
const publicKey = import.meta.env.PUBLIC_MAIL_PUBLIC_KEY ?? '';

const EMAILJS_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ContactForm {
    name: string;
    email: string;
    message: string;
}

export type FieldErrors = Partial<Record<keyof ContactForm, string[]>>;

export class FormValidationError extends Error {
    readonly fieldErrors: FieldErrors;

    constructor(fieldErrors: FieldErrors) {
        super('Form validation failed');
        this.name = 'FormValidationError';
        this.fieldErrors = fieldErrors;
    }

    flatten() {
        return { fieldErrors: this.fieldErrors };
    }
}

export type SafeParseResult =
    | { success: true; data: ContactForm }
    | { success: false; error: FormValidationError };

export const formSchema = {
    safeParse(input: unknown): SafeParseResult {
        const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
        const name = typeof raw.name === 'string' ? raw.name : '';
        const email = typeof raw.email === 'string' ? raw.email : '';
        const message = typeof raw.message === 'string' ? raw.message : '';

        const fieldErrors: FieldErrors = {};
        if (name.length < 2) fieldErrors.name = ['Name must be at least 2 characters'];
        if (!EMAIL_RE.test(email)) fieldErrors.email = ['Please enter a valid email'];
        if (message.length < 10) fieldErrors.message = ['Message must be at least 10 characters'];

        if (Object.keys(fieldErrors).length > 0) {
            return { success: false, error: new FormValidationError(fieldErrors) };
        }
        return { success: true, data: { name, email, message } };
    },

    parse(input: unknown): ContactForm {
        const result = this.safeParse(input);
        if (!result.success) throw result.error;
        return result.data;
    },
};

export let formErrors: {
    name?: string;
    email?: string;
    message?: string;
} = {};

/**
 * Sends the message through EmailJS REST API directly (zero client SDK overhead).
 * Resolves true on success, false on failure (including the "not wired yet"
 * case where the env ids are empty). Never throws — the caller renders an
 * inline status instead of a blocking alert().
 */
export async function onSubmit(values: ContactForm): Promise<boolean> {
    if (!serviceId || !mailTemplateId || !publicKey) {
        return false;
    }

    try {
        const response = await fetch(EMAILJS_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                lib_version: '3.2.0',
                user_id: publicKey,
                service_id: serviceId,
                template_id: mailTemplateId,
                template_params: {
                    name: values.name,
                    email: values.email,
                    message: values.message,
                },
            }),
        });

        return response.ok;
    } catch {
        return false;
    }
}
