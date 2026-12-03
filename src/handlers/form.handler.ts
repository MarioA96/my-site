import { z } from "zod";
import emailjs from 'emailjs-com';

// PUBLIC_ prefix required: Astro only exposes env vars starting with PUBLIC_
// to client bundles (the form is a client island). Left unset in production
// for now — EmailJS is not wired yet. The e2e suite builds dist with FAKE
// values (tests/e2e/build-test.mjs) so it can intercept and mock the API
// call; never put real keys/IDs here.
const serviceId = import.meta.env.PUBLIC_MAIL_SERVICE_ID ?? '';
const mailTemplateId = import.meta.env.PUBLIC_MAIL_TEMPLATE_ID ?? '';
const publicKey = import.meta.env.PUBLIC_MAIL_PUBLIC_KEY ?? '';


export const formSchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Please enter a valid email'),
    message: z.string().min(10, 'Message must be at least 10 characters')
});


type ContactForm = z.infer<typeof formSchema>;
export let formErrors: { 
    name?: string, 
    email?: string, 
    message?: string 
} = {};


/**
 * Sends the message through EmailJS.
 * Resolves true on success, false on failure (including the "not wired yet"
 * case where the env ids are empty). Never throws — the caller renders an
 * inline status instead of a blocking alert().
 */
export async function onSubmit(values: ContactForm): Promise<boolean> {
    const emailParams = {
        name: values.name,
        email: values.email,
        message: values.message,
    };

    try {
        const response = await emailjs.send(
            serviceId,
            mailTemplateId,
            emailParams,
            publicKey
        );
        console.log('Correo enviado exitosamente:', response.status, response.text);
        return true;
    } catch (error) {
        console.error('Error al enviar el correo:', error);
        return false;
    }
};
