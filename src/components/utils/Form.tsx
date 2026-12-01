import { cva, cx } from "styled-system/css";


const formStyles = cva({
    base: {
        display: 'flex',
        order: '2',
        flexDirection: 'column',
        width: {
            xsm: '100%'
        },
        height: {
            xsm: 'fit-content'
        },
        '& button#submit_button': {
            display: 'flex',
            width: {
                xsm: '100%'
            },
            height: '45px',
            rounded: 'sm',
            cursor: 'pointer',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'ubuntu_regular'
        }
    }
});


import { formSchema, formErrors, onSubmit } from '../../handlers/form.handler.ts';
import { ZodError } from 'zod';
import { useState } from "react";

type SendStatus = 'idle' | 'sending' | 'success' | 'error';

export default function Form() {

    const [nameError, setNameError] = useState("");
    const [emailError, setEmailError] = useState("");
    const [messageError, setMessageError] = useState("");
    const [sendStatus, setSendStatus] = useState<SendStatus>('idle');

    const updateErrorsStatus = () => {
        setNameError(formErrors.name || "");
        setEmailError(formErrors.email || "");
        setMessageError(formErrors.message || "");
    }

    const formAction = async (formData: HTMLFormElement) => {
        try {
            const data = new FormData(formData);
            const formDataForm = {
                name: data.get('name') as string,
                email: data.get('email') as string,
                message: data.get('textarea') as string
            };

            const validatedData = formSchema.parse(formDataForm);

            formErrors.name = undefined;
            formErrors.email = undefined;
            formErrors.message = undefined;
            updateErrorsStatus();

            setSendStatus('sending');
            const sent = await onSubmit(validatedData);
            setSendStatus(sent ? 'success' : 'error');
        } catch (error) {
            if (error instanceof ZodError) {
                const errors = error.flatten().fieldErrors;

                formErrors.name = errors.name?.[0];
                formErrors.email = errors.email?.[0];
                formErrors.message = errors.message?.[0];

                updateErrorsStatus();
                setSendStatus('idle');
            }
        }
    }

    return (
        <>
            <form onSubmit={(e) => { e.preventDefault(); void formAction(e.currentTarget); }} id="form_content__box" className={cx( formStyles({}),"tw-form_content__box" )}>
                <label htmlFor="input_name" className="sr-only">Nombre</label>
                <input
                    type="text"
                    name="name"
                    id="input_name"
                    className="tw-form_input"
                    placeholder="Nombre"
                    autoComplete="name"
                    aria-invalid={nameError ? true : undefined}
                    aria-describedby={nameError ? 'label_error_name' : undefined}
                />
                <p id="label_error_name" role="alert" className="label_error">{ nameError }</p>

                <label htmlFor="input_email" className="sr-only">Email</label>
                <input
                    type="email"
                    name="email"
                    id="input_email"
                    className="tw-form_input"
                    placeholder="Email"
                    autoComplete="email"
                    aria-invalid={emailError ? true : undefined}
                    aria-describedby={emailError ? 'label_error_email' : undefined}
                />
                <p id="label_error_email" role="alert" className="label_error">{ emailError }</p>

                <label htmlFor="textarea_message" className="sr-only">Mensaje</label>
                <textarea
                    name="textarea"
                    id="textarea_message"
                    rows={7}
                    cols={50}
                    placeholder="Mensaje"
                    aria-invalid={messageError ? true : undefined}
                    aria-describedby={messageError ? 'label_error_message' : undefined}
                />
                <p id="label_error_message" role="alert" className="label_error">{ messageError }</p>

                <button type="submit" id="submit_button" disabled={sendStatus === 'sending'}>
                    {sendStatus === 'sending' ? 'Enviando…' : 'Enviar'}
                </button>

                {/* Inline status region — replaces the old blocking alert() */}
                <p id="form_status" role="status" className="form_status" data-status={sendStatus}>
                    {sendStatus === 'success' && '¡Correo enviado exitosamente!'}
                    {sendStatus === 'error' && 'Hubo un error al enviar el correo. Inténtalo de nuevo.'}
                </p>
            </form>

            <style>
                {
                `
                    @reference "../../styles/global.css";

                    .tw-form_content__box {
                        margin-top: 20px;
                        & input.tw-form_input {
                            background-color: #121212;
                            padding: 10px;
                            color: #dfdfdf;
                            border: #212121 solid 1px;
                            margin-top: 20px;
                            font-size: 16px;
                            font-family: var(--fonts-ubuntu_regular);
                            @apply rounded-sm;
                        };
                        & p.label_error {
                            color: #ff6b6b;
                            margin-top: calc(var(--spacing) * 2) /* 0.5rem = 8px */;
                            font-size: 14px;
                            min-height: 1.2em;
                        };
                        & input.tw-form_input:focus {
                            outline: 2px solid #a476ff;
                        };
                        & textarea {
                            background-color: #121212;
                            padding: 10px;
                            color: #dfdfdf;
                            border: #212121 solid 1px;
                            margin-top: 20px;
                            font-size: 16px;
                            font-family: var(--fonts-ubuntu_regular);
                        };
                        & textarea:focus {
                            outline: 2px solid #a476ff;
                        };
                        & button {
                            margin-top: 20px;
                            background-color: #191919;
                            color: #8c8c8c;
                        };
                        & button:hover:not(:disabled) {
                            background-color: #1f1f1f;
                            color: #dfdfdf;
                        };
                        & button:disabled {
                            cursor: not-allowed;
                            opacity: 0.7;
                        };
                        & p.form_status {
                            margin-top: 12px;
                            font-size: 14px;
                            min-height: 1.2em;
                            &[data-status="success"] { color: #4ade80; };
                            &[data-status="error"] { color: #ff6b6b; };
                            &[data-status="sending"] { color: #8c8c8c; };
                        };
                    }

                    /* Visually hidden but announced by screen readers */
                    .sr-only {
                        position: absolute;
                        width: 1px;
                        height: 1px;
                        padding: 0;
                        margin: -1px;
                        overflow: hidden;
                        clip: rect(0, 0, 0, 0);
                        white-space: nowrap;
                        border-width: 0;
                    }
                `
                }
            </style>
        </>
    );
}
