import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Bootstraps Swagger API documentation onto the given NestJS application.
 */
export function setupSwagger(app: INestApplication): void {
  const options = new DocumentBuilder()
    .setTitle('Multi-Tenant SaaS API')
    .setDescription('The API documentation for the Multi-Tenant SaaS platform backend skeleton.')
    .setVersion('1.0')
    .addApiKey({
      type: 'apiKey',
      name: 'x-tenant-id',
      in: 'header',
      description: 'The tenant identifier context for scoping database queries',
    }, 'tenant-id')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, options);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
}
