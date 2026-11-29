<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class DeviceCustodyMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    /**
     * @param  array{
     *   orgName: string,
     *   actionLabel: string,
     *   deviceName: string,
     *   deviceId: string,
     *   serialNumber: string,
     *   kind: string,
     *   brand: string,
     *   fromEmployee: ?string,
     *   fromDepartment: ?string,
     *   toEmployee: string,
     *   toDepartment: string,
     *   date: string,
     *   condition: ?string,
     *   notes: ?string,
     *   performedBy: string,
     * }  $details
     */
    public function __construct(public array $details)
    {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "{$this->details['actionLabel']}: {$this->details['deviceName']}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.device-custody',
            with: ['details' => $this->details],
        );
    }
}
