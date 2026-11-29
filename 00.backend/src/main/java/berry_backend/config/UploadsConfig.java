package berry_backend.config;

import berry_backend.service.ArmazenamentoImagens;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.concurrent.TimeUnit;

/**
 * Serve as imagens enviadas em /uploads/{nome}, a partir da pasta app.uploads.dir.
 * Cada arquivo tem nome único e nunca é alterado (substituir gera um nome novo),
 * por isso o navegador pode guardá-lo em cache por muito tempo.
 */
@Configuration
public class UploadsConfig implements WebMvcConfigurer {

    private final ArmazenamentoImagens armazenamento;

    public UploadsConfig(ArmazenamentoImagens armazenamento) {
        this.armazenamento = armazenamento;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String local = armazenamento.pasta().toUri().toString();
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations(local.endsWith("/") ? local : local + "/")
                .setCacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable());
    }
}
